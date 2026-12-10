/**
 * Timetable Constraint Satisfaction Problem (CSP) Solver & Conflict Auditor
 */

class TimetableSolver {
  constructor(dataStore) {
    this.ds = dataStore;
  }

  /**
   * Run automated conflict-free timetable generation
   * Uses heuristic MRV (Minimum Remaining Values) + Backtracking with restarts
   */
  generate() {
    const startTime = performance.now();
    const settings = this.ds.getSettings();
    const days = settings.days;
    // Academic periods (excluding lunch/breaks)
    const allPeriods = settings.periods;
    const academicPeriods = allPeriods.filter(p => !p.isBreak);
    const breakPeriodIds = new Set(allPeriods.filter(p => p.isBreak).map(p => p.id));

    const batches = this.ds.getBatches();
    const courses = this.ds.getCourses();
    const facultyList = this.ds.getFaculty();
    const rooms = this.ds.getRooms();

    // 1. Build faculty unavailability lookup and discrete units to schedule
    const facultyUnavailable = {}; // `${facId}_${day}_${periodId}` or `${facId}_${day}_ALL`
    const facultyBlockedCount = {};
    facultyList.forEach(fac => {
      const slots = Array.isArray(fac.unavailableSlots) ? fac.unavailableSlots : [];
      facultyBlockedCount[fac.id] = 0;
      slots.forEach(s => {
        if (!s || !s.day) return;
        if (s.periodId === null || s.periodId === undefined || s.periodId === "ALL") {
          facultyUnavailable[`${fac.id}_${s.day}_ALL`] = true;
          facultyBlockedCount[fac.id] += academicPeriods.length;
        } else {
          facultyUnavailable[`${fac.id}_${s.day}_${Number(s.periodId)}`] = true;
          facultyBlockedCount[fac.id] += 1;
        }
      });
    });

    // 1.5 Pre-place Fixed Course Slots into initial fixedState
    const fixedState = {
      schedule: [],
      batchOccupied: {},
      facultyOccupied: {},
      roomOccupied: {},
      batchDayCourseCount: {},
      unplacedUnits: []
    };

    const pickSuitableRooms = (roomType, preferredRoom, studentCount) => {
      let suitable = rooms.filter(r => {
        if (roomType === "lab" && r.type !== "lab") return false;
        if (roomType !== "lab" && r.type === "lab") return false;
        if (r.capacity < studentCount) return false;
        return true;
      });
      if (suitable.length === 0) {
        suitable = rooms.filter(r => r.capacity >= studentCount);
        if (suitable.length === 0) suitable = [...rooms];
      }
      suitable.sort((a, b) => {
        if (a.id === preferredRoom) return -1;
        if (b.id === preferredRoom) return 1;
        return 0;
      });
      return suitable;
    };

    let units = [];
    courses.forEach(course => {
      const batch = batches.find(b => b.id === course.batchId);
      if (!batch) return;

      const duration = Math.max(1, course.duration || 1);
      const plannedHours = typeof this.ds.getPlannedHoursForCourse === "function"
        ? this.ds.getPlannedHoursForCourse(course)
        : (course.periodsPerWeek || duration);
      if (plannedHours <= 0) return;

      const totalSessions = Math.max(1, Math.round(plannedHours / duration));
      const roomType = course.roomType || (course.isLab ? "lab" : "lecture");
      const preferredRoom = course.preferredRoom || batch.defaultRoom || null;
      const studentCount = batch.studentCount || 40;

      // Place any fixed slots configured for this course first
      const rawFixed = Array.isArray(course.fixedSlots) ? course.fixedSlots : [];
      let placedFixedCount = 0;

      rawFixed.forEach((fs, idx) => {
        if (!fs || !fs.day || fs.periodId === undefined || fs.periodId === null) return;
        if (!days.includes(fs.day)) return;
        const pIdx = allPeriods.findIndex(p => Number(p.id) === Number(fs.periodId));
        if (pIdx === -1 || allPeriods[pIdx].isBreak) return;
        if (pIdx + duration > allPeriods.length) return;

        const periodIdsInBlock = [];
        let blockOk = true;
        for (let off = 0; off < duration; off++) {
          if (allPeriods[pIdx + off].isBreak) {
            blockOk = false;
            break;
          }
          periodIdsInBlock.push(allPeriods[pIdx + off].id);
        }
        if (!blockOk) return;

        // Choose room: explicit fixed room -> free suitable room -> fallback preferred/first room
        const candidateRooms = pickSuitableRooms(roomType, fs.roomId || preferredRoom, studentCount);
        let chosenRoom = candidateRooms[0] || rooms[0];
        for (const rm of candidateRooms) {
          const free = periodIdsInBlock.every(pid => !fixedState.roomOccupied[`${rm.id}_${fs.day}_${pid}`]);
          if (free) {
            chosenRoom = rm;
            break;
          }
        }
        if (!chosenRoom) return;

        const entry = {
          id: `fixed_${course.id}_${idx}`,
          batchId: course.batchId,
          courseId: course.id,
          facultyId: course.facultyId,
          roomId: chosenRoom.id,
          day: fs.day,
          periodId: allPeriods[pIdx].id,
          duration: duration,
          isLab: course.isLab || false,
          isFixed: true
        };

        fixedState.schedule.push(entry);
        periodIdsInBlock.forEach(pid => {
          fixedState.batchOccupied[`${course.batchId}_${fs.day}_${pid}`] = true;
          if (course.facultyId) {
            fixedState.facultyOccupied[`${course.facultyId}_${fs.day}_${pid}`] = true;
          }
          fixedState.roomOccupied[`${chosenRoom.id}_${fs.day}_${pid}`] = true;
        });
        const bdcKey = `${course.batchId}_${fs.day}_${course.id}`;
        fixedState.batchDayCourseCount[bdcKey] = (fixedState.batchDayCourseCount[bdcKey] || 0) + 1;
        placedFixedCount++;
      });

      const remainingCount = Math.max(0, totalSessions - placedFixedCount);
      for (let i = 0; i < remainingCount; i++) {
        units.push({
          unitId: `${course.id}_${i}`,
          courseId: course.id,
          batchId: course.batchId,
          facultyId: course.facultyId,
          isLab: course.isLab || false,
          duration: duration,
          totalSessions: totalSessions,
          roomType: roomType,
          preferredRoom: preferredRoom,
          title: course.title,
          code: course.code,
          studentCount: studentCount
        });
      }
    });

    // Heuristic Sort (MRV):
    // 1. Multi-period / Labs first (most restrictive)
    // 2. Faculty with more unavailable constraints first
    // 3. High-demand faculty courses next
    const facultyLoad = {};
    units.forEach(u => {
      if (u.facultyId) {
        facultyLoad[u.facultyId] = (facultyLoad[u.facultyId] || 0) + u.duration;
      }
    });

    units.sort((a, b) => {
      if (a.isLab !== b.isLab) return a.isLab ? -1 : 1;
      if (b.duration !== a.duration) return b.duration - a.duration;
      const blockedA = facultyBlockedCount[a.facultyId] || 0;
      const blockedB = facultyBlockedCount[b.facultyId] || 0;
      if (blockedB !== blockedA) return blockedB - blockedA;
      const loadA = facultyLoad[a.facultyId] || 0;
      const loadB = facultyLoad[b.facultyId] || 0;
      return loadB - loadA;
    });

    // 2. Two-phase Backtracking Solver with Restarts
    // Phase 1: Strictly enforce alternating (non-continuous) faculty classes.
    // Phase 2 (Extreme-case fallback): Only if Phase 1 cannot place all units, allow continuous classes as last resort.
    const preventContinuousFaculty = settings.preventContinuousFaculty !== false;
    const MAX_RESTARTS = 30;
    const MAX_ITERATIONS_PER_RESTART = 8000;
    let bestResult = null;
    let minUnplaced = Infinity;
    let bestContinuousCount = Infinity;
    let totalIterations = 0;

    const runPhase = (allowContinuousFaculty, restartsLimit) => {
      for (let restart = 0; restart < restartsLimit; restart++) {
        let state = {
          schedule: [...fixedState.schedule], // start from pre-placed fixed slots
          batchOccupied: { ...fixedState.batchOccupied },
          facultyOccupied: { ...fixedState.facultyOccupied },
          roomOccupied: { ...fixedState.roomOccupied },
          batchDayCourseCount: { ...fixedState.batchDayCourseCount },
          unplacedUnits: []
        };

        // Slight randomization on restarts after the first attempt
        let unitsToSchedule = [...units];
        if (restart > 0) {
          // Shuffle within same priority tiers to find alternate search paths
          unitsToSchedule.sort((a, b) => {
            if (a.isLab !== b.isLab) return a.isLab ? -1 : 1;
            if (b.duration !== a.duration) return b.duration - a.duration;
            return Math.random() - 0.5;
          });
        }

        let iterations = 0;
        const success = this._backtrack(
          0,
          unitsToSchedule,
          state,
          days,
          allPeriods,
          breakPeriodIds,
          rooms,
          facultyUnavailable,
          allowContinuousFaculty,
          () => {
            iterations++;
            totalIterations++;
            return iterations > MAX_ITERATIONS_PER_RESTART;
          }
        );

        const placedFlexible = state.schedule.length - fixedState.schedule.length;
        const unplaced = success ? 0 : (unitsToSchedule.length - placedFlexible);
        const contCount = this.countContinuousFacultyTransitions(state.schedule);

        if (
          unplaced < minUnplaced ||
          (unplaced === minUnplaced && contCount < bestContinuousCount)
        ) {
          minUnplaced = unplaced;
          bestContinuousCount = contCount;
          bestResult = [...state.schedule];
        }

        if (success && contCount === 0) {
          return true;
        }
      }
      return false;
    };

    let solvedCleanly = false;
    if (preventContinuousFaculty) {
      // Phase 1: Strictly alternating (no continuous classes for faculty)
      solvedCleanly = runPhase(false, MAX_RESTARTS);
      // Phase 2: Extreme-case fallback only if Phase 1 could not fit all units
      if (!solvedCleanly && minUnplaced > 0) {
        runPhase(true, MAX_RESTARTS);
      }
    } else {
      runPhase(true, MAX_RESTARTS);
    }

    const durationMs = Math.round(performance.now() - startTime);

    // Audit generated schedule
    const conflicts = this.auditSchedule(bestResult);
    const continuousFacultyCount = this.countContinuousFacultyTransitions(bestResult || []);

    return {
      success: minUnplaced === 0 && conflicts.length === 0,
      entries: bestResult || [],
      unplacedCount: minUnplaced,
      totalUnits: units.length,
      iterations: totalIterations,
      durationMs: durationMs,
      conflicts: conflicts,
      continuousFacultyCount,
      usedExtremeContinuousFallback: preventContinuousFaculty && !solvedCleanly && continuousFacultyCount > 0
    };
  }

  /**
   * Internal recursive backtrack search
   */
  _backtrack(unitIndex, units, state, days, allPeriods, breakPeriodIds, rooms, facultyUnavailable, allowContinuousFaculty, checkLimit) {
    if (unitIndex >= units.length) {
      return true; // All units placed!
    }

    if (checkLimit()) {
      return false; // Iteration ceiling reached for this restart
    }

    const unit = units[unitIndex];

    // Find valid candidate slots: { day, periodId, room }
    const candidates = this._getCandidates(unit, state, days, allPeriods, breakPeriodIds, rooms, facultyUnavailable, allowContinuousFaculty);

    for (const cand of candidates) {
      // Try placing
      this._applyPlacement(unit, cand, state);

      if (this._backtrack(unitIndex + 1, units, state, days, allPeriods, breakPeriodIds, rooms, facultyUnavailable, allowContinuousFaculty, checkLimit)) {
        return true;
      }

      // Revert placement
      this._revertPlacement(unit, cand, state);
    }

    return false;
  }

  _hasAdjacentFacultyClass(facultyId, day, pIdx, duration, allPeriods, facultyOccupied) {
    if (!facultyId) return false;
    // Check slot immediately before this block (only if not separated by a break)
    if (pIdx - 1 >= 0 && !allPeriods[pIdx - 1].isBreak) {
      const leftPid = allPeriods[pIdx - 1].id;
      if (facultyOccupied[`${facultyId}_${day}_${leftPid}`]) return true;
    }
    // Check slot immediately after this block (only if not separated by a break)
    if (pIdx + duration < allPeriods.length && !allPeriods[pIdx + duration].isBreak) {
      const rightPid = allPeriods[pIdx + duration].id;
      if (facultyOccupied[`${facultyId}_${day}_${rightPid}`]) return true;
    }
    return false;
  }

  _getCandidates(unit, state, days, allPeriods, breakPeriodIds, rooms, facultyUnavailable, allowContinuousFaculty = false) {
    const preferredCandidates = [];
    const fallbackContinuousCandidates = [];
    const duration = unit.duration;

    // Filter suitable rooms
    let suitableRooms = rooms.filter(r => {
      // Match room type: lab needs lab; lecture needs lecture or auditorium
      if (unit.roomType === "lab" && r.type !== "lab") return false;
      if (unit.roomType !== "lab" && r.type === "lab") return false;
      // Room capacity
      if (r.capacity < unit.studentCount) return false;
      return true;
    });

    if (suitableRooms.length === 0) {
      // Fallback: any room with enough capacity
      suitableRooms = rooms.filter(r => r.capacity >= unit.studentCount);
      if (suitableRooms.length === 0) suitableRooms = [...rooms];
    }

    // Sort rooms to prefer preferredRoom
    suitableRooms.sort((a, b) => {
      if (a.id === unit.preferredRoom) return -1;
      if (b.id === unit.preferredRoom) return 1;
      return 0;
    });

    // Loop through days
    for (const day of days) {
      // Hard constraint: faculty unavailable for the entire day
      if (unit.facultyId && facultyUnavailable[`${unit.facultyId}_${day}_ALL`]) {
        continue;
      }

      // Soft constraint: keep courses distributed across days (allow >1 only if sessions > working days)
      const maxSameDay = Math.max(1, Math.ceil((unit.totalSessions || 1) / Math.max(1, days.length)));
      const courseCountToday = state.batchDayCourseCount[`${unit.batchId}_${day}_${unit.courseId}`] || 0;
      if (courseCountToday >= maxSameDay) {
        continue;
      }

      // Loop through periods
      for (let pIdx = 0; pIdx < allPeriods.length; pIdx++) {
        const startPeriod = allPeriods[pIdx];
        if (startPeriod.isBreak) continue;

        // Check if continuous block fits without crossing breaks or end of day
        if (pIdx + duration > allPeriods.length) continue;

        let blockValid = true;
        let periodIdsInBlock = [];

        for (let offset = 0; offset < duration; offset++) {
          const currentP = allPeriods[pIdx + offset];
          if (currentP.isBreak) {
            blockValid = false;
            break;
          }
          periodIdsInBlock.push(currentP.id);
        }

        if (!blockValid) continue;

        // Check Batch and Faculty availability (including faculty unavailable slots) for all slots in block
        let isBatchFree = true;
        let isFacultyFree = true;

        for (const pId of periodIdsInBlock) {
          if (state.batchOccupied[`${unit.batchId}_${day}_${pId}`]) {
            isBatchFree = false;
            break;
          }
          if (unit.facultyId && (
            state.facultyOccupied[`${unit.facultyId}_${day}_${pId}`] ||
            facultyUnavailable[`${unit.facultyId}_${day}_${pId}`]
          )) {
            isFacultyFree = false;
            break;
          }
        }

        if (!isBatchFree || !isFacultyFree) continue;

        const isContinuous = this._hasAdjacentFacultyClass(
          unit.facultyId,
          day,
          pIdx,
          duration,
          allPeriods,
          state.facultyOccupied
        );
        if (isContinuous && !allowContinuousFaculty) {
          continue;
        }

        // Find an available suitable room for the block
        for (const room of suitableRooms) {
          let isRoomFree = true;
          for (const pId of periodIdsInBlock) {
            if (state.roomOccupied[`${room.id}_${day}_${pId}`]) {
              isRoomFree = false;
              break;
            }
          }

          if (isRoomFree) {
            const candObj = {
              day: day,
              startPeriodId: startPeriod.id,
              periodIds: periodIdsInBlock,
              room: room
            };
            if (isContinuous) {
              fallbackContinuousCandidates.push(candObj);
            } else {
              preferredCandidates.push(candObj);
            }
            break; // Found best room for this slot, avoid duplicate slot candidates
          }
        }
      }
    }

    // Always try non-continuous (alternating) slots first, and continuous slots only as extreme fallback
    return [...preferredCandidates, ...fallbackContinuousCandidates];
  }

  _applyPlacement(unit, cand, state) {
    const entryId = "entry_" + unit.unitId;
    const entry = {
      id: entryId,
      batchId: unit.batchId,
      courseId: unit.courseId,
      facultyId: unit.facultyId,
      roomId: cand.room.id,
      day: cand.day,
      periodId: cand.startPeriodId,
      duration: unit.duration,
      isLab: unit.isLab
    };

    state.schedule.push(entry);

    for (const pId of cand.periodIds) {
      state.batchOccupied[`${unit.batchId}_${cand.day}_${pId}`] = true;
      if (unit.facultyId) {
        state.facultyOccupied[`${unit.facultyId}_${cand.day}_${pId}`] = true;
      }
      state.roomOccupied[`${cand.room.id}_${cand.day}_${pId}`] = true;
    }

    const key = `${unit.batchId}_${cand.day}_${unit.courseId}`;
    state.batchDayCourseCount[key] = (state.batchDayCourseCount[key] || 0) + 1;
  }

  _revertPlacement(unit, cand, state) {
    state.schedule.pop();

    for (const pId of cand.periodIds) {
      delete state.batchOccupied[`${unit.batchId}_${cand.day}_${pId}`];
      if (unit.facultyId) {
        delete state.facultyOccupied[`${unit.facultyId}_${cand.day}_${pId}`];
      }
      delete state.roomOccupied[`${cand.room.id}_${cand.day}_${pId}`];
    }

    const key = `${unit.batchId}_${cand.day}_${unit.courseId}`;
    state.batchDayCourseCount[key] = (state.batchDayCourseCount[key] || 1) - 1;
    if (state.batchDayCourseCount[key] <= 0) {
      delete state.batchDayCourseCount[key];
    }
  }

  /**
   * Audit an existing schedule and identify ALL hard and soft constraint violations
   */
  auditSchedule(timetableEntries) {
    const entries = timetableEntries || this.ds.getTimetable();
    const settings = this.ds.getSettings();
    const allPeriods = settings.periods;
    const breakPeriodIds = new Set(allPeriods.filter(p => p.isBreak).map(p => p.id));
    const conflicts = [];

    // Map: slotKey => list of entries occupying it
    const batchMap = {};
    const facultyMap = {};
    const roomMap = {};

    entries.forEach(entry => {
      const duration = entry.duration || 1;
      const startPIndex = allPeriods.findIndex(p => p.id === entry.periodId);
      if (startPIndex === -1) return;

      for (let offset = 0; offset < duration; offset++) {
        const pObj = allPeriods[startPIndex + offset];
        if (!pObj) continue;
        const pId = pObj.id;

        // Check if scheduled during a break
        if (breakPeriodIds.has(pId)) {
          conflicts.push({
            type: "BREAK_OVERLAP",
            severity: "critical",
            entryId: entry.id,
            message: `Class is scheduled during break period (${pObj.label}) on ${entry.day}.`,
            details: entry
          });
        }

        // Batch clash
        const bKey = `${entry.batchId}_${entry.day}_${pId}`;
        if (!batchMap[bKey]) batchMap[bKey] = [];
        batchMap[bKey].push(entry);

        // Faculty clash & availability check
        if (entry.facultyId) {
          const fKey = `${entry.facultyId}_${entry.day}_${pId}`;
          if (!facultyMap[fKey]) facultyMap[fKey] = [];
          facultyMap[fKey].push(entry);

          if (typeof this.ds.isFacultyUnavailable === "function" && this.ds.isFacultyUnavailable(entry.facultyId, entry.day, pId)) {
            const fac = this.ds.getFacultyById(entry.facultyId);
            const facName = fac ? fac.name : entry.facultyId;
            conflicts.push({
              type: "FACULTY_UNAVAILABLE",
              severity: "critical",
              entryId: entry.id,
              message: `Unavailable slot violation: ${facName} marked ${entry.day} (${pObj.label}) as unavailable and cannot take class.`,
              details: entry
            });
          }
        }

        // Room clash
        if (entry.roomId) {
          const rKey = `${entry.roomId}_${entry.day}_${pId}`;
          if (!roomMap[rKey]) roomMap[rKey] = [];
          roomMap[rKey].push(entry);
        }
      }

      // Check room type mismatch
      const course = this.ds.getCourseById(entry.courseId);
      const room = this.ds.getRoomById(entry.roomId);
      const batch = this.ds.getBatchById(entry.batchId);

      if (course && room) {
        if (course.isLab && room.type !== "lab") {
          conflicts.push({
            type: "LAB_ROOM_MISMATCH",
            severity: "warning",
            entryId: entry.id,
            message: `Lab course '${course.title}' is assigned to non-lab room '${room.name}'.`,
            details: entry
          });
        }
        if (batch && room.capacity < batch.studentCount) {
          conflicts.push({
            type: "ROOM_CAPACITY_EXCEEDED",
            severity: "warning",
            entryId: entry.id,
            message: `Room '${room.name}' capacity (${room.capacity}) is lower than batch strength (${batch.studentCount}).`,
            details: entry
          });
        }
      }
    });

    // Check Batch Overlaps
    Object.keys(batchMap).forEach(key => {
      const list = batchMap[key];
      if (list.length > 1) {
        const batch = this.ds.getBatchById(list[0].batchId);
        const batchName = batch ? batch.name : list[0].batchId;
        conflicts.push({
          type: "BATCH_DOUBLE_BOOKING",
          severity: "critical",
          message: `Class overlap: '${batchName}' has ${list.length} conflicting classes scheduled at ${key.split("_")[1]} period.`,
          entries: list
        });
      }
    });

    // Check Faculty Overlaps
    Object.keys(facultyMap).forEach(key => {
      const list = facultyMap[key];
      if (list.length > 1) {
        const fac = this.ds.getFacultyById(list[0].facultyId);
        const facName = fac ? fac.name : list[0].facultyId;
        const [facId, day, pId] = key.split("_");
        conflicts.push({
          type: "FACULTY_DOUBLE_BOOKING",
          severity: "critical",
          message: `Instructor clash: ${facName} is assigned to teach multiple classes simultaneously on ${day} (Period ID ${pId}).`,
          entries: list
        });
      }
    });

    // Check Room Overlaps
    Object.keys(roomMap).forEach(key => {
      const list = roomMap[key];
      if (list.length > 1) {
        const room = this.ds.getRoomById(list[0].roomId);
        const roomName = room ? room.name : list[0].roomId;
        const [rId, day, pId] = key.split("_");
        conflicts.push({
          type: "ROOM_DOUBLE_BOOKING",
          severity: "critical",
          message: `Room clash: ${roomName} is double-booked by multiple batches on ${day} (Period ID ${pId}).`,
          entries: list
        });
      }
    });

    return conflicts;
  }

  /**
   * Count how many times a faculty has two separate classes back-to-back without a break
   */
  countContinuousFacultyTransitions(entries) {
    if (!Array.isArray(entries) || entries.length === 0) return 0;
    const settings = this.ds.getSettings();
    const allPeriods = settings.periods || [];
    const days = settings.days || [];

    // Map `${facultyId}_${day}_${pIdx}` => entry.id
    const slotOwner = {};
    entries.forEach(entry => {
      if (!entry.facultyId) return;
      const startIdx = allPeriods.findIndex(p => p.id === entry.periodId);
      if (startIdx === -1) return;
      const dur = entry.duration || 1;
      for (let off = 0; off < dur; off++) {
        if (allPeriods[startIdx + off]) {
          slotOwner[`${entry.facultyId}_${entry.day}_${startIdx + off}`] = entry.id;
        }
      }
    });

    const facultyIds = new Set(entries.map(e => e.facultyId).filter(Boolean));
    let transitions = 0;

    facultyIds.forEach(fid => {
      days.forEach(day => {
        for (let i = 0; i < allPeriods.length - 1; i++) {
          if (allPeriods[i].isBreak || allPeriods[i + 1].isBreak) continue;
          const curId = slotOwner[`${fid}_${day}_${i}`];
          const nextId = slotOwner[`${fid}_${day}_${i + 1}`];
          if (curId && nextId && curId !== nextId) {
            transitions++;
          }
        }
      });
    });

    return transitions;
  }

  /**
   * Check whether placing/moving an entry creates a back-to-back class for its faculty
   */
  wouldCauseContinuousFacultyClass(proposedEntry, ignoreEntryId = null) {
    if (!proposedEntry || !proposedEntry.facultyId) return false;
    const settings = this.ds.getSettings();
    const allPeriods = settings.periods || [];
    const pIdx = allPeriods.findIndex(p => p.id === proposedEntry.periodId);
    if (pIdx === -1) return false;

    const existing = this.ds.getTimetable().filter(
      e => e.id !== ignoreEntryId && e.facultyId === proposedEntry.facultyId && e.day === proposedEntry.day
    );

    const facultyOccupied = {};
    existing.forEach(e => {
      const idx = allPeriods.findIndex(p => p.id === e.periodId);
      if (idx === -1) return;
      const dur = e.duration || 1;
      for (let off = 0; off < dur; off++) {
        if (allPeriods[idx + off]) {
          facultyOccupied[`${e.facultyId}_${e.day}_${allPeriods[idx + off].id}`] = true;
        }
      }
    });

    return this._hasAdjacentFacultyClass(
      proposedEntry.facultyId,
      proposedEntry.day,
      pIdx,
      proposedEntry.duration || 1,
      allPeriods,
      facultyOccupied
    );
  }

  /**
   * Quick clash check for single slot assignment / manual drag-drop
   */
  checkSinglePlacementClash(proposedEntry, ignoreEntryId = null) {
    const existing = this.ds.getTimetable().filter(e => e.id !== ignoreEntryId);
    const simulated = [...existing, proposedEntry];
    const allConflicts = this.auditSchedule(simulated);
    const relevant = allConflicts.filter(c => {
      if (c.entryId === proposedEntry.id) return true;
      if (c.entries && c.entries.some(e => e.id === proposedEntry.id || (e.courseId === proposedEntry.courseId && e.day === proposedEntry.day))) return true;
      return false;
    });

    return {
      hasClash: relevant.length > 0,
      conflicts: relevant,
      continuousWarning: this.wouldCauseContinuousFacultyClass(proposedEntry, ignoreEntryId)
    };
  }
}

if (typeof globalThis !== "undefined") {
  globalThis.TimetableSolver = TimetableSolver;
}
