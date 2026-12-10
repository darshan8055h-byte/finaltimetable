/**
 * UniSchedule UI Controller & View Renderer
 */

class UIController {
  constructor(dataStore, solver) {
    this.ds = dataStore;
    this.solver = solver;

    // View state
    this.currentView = "batch"; // 'batch' | 'faculty' | 'room' | 'master' | 'management'
    this.selectedBatchId = null;
    this.selectedFacultyId = null;
    this.selectedRoomId = null;
    this.managementTab = "courses"; // 'courses' | 'faculty' | 'rooms' | 'batches'

    // Drag & Drop tracking
    this.draggedEntryId = null;
  }

  init() {
    // Set default selections
    const batches = this.ds.getBatches();
    if (batches.length > 0) this.selectedBatchId = batches[0].id;

    const faculty = this.ds.getFaculty();
    if (faculty.length > 0) this.selectedFacultyId = faculty[0].id;

    const rooms = this.ds.getRooms();
    if (rooms.length > 0) this.selectedRoomId = rooms[0].id;

    this.render();
  }

  render() {
    this.renderSidebar();
    this.renderTopNav();
    this.renderStats();
    this.renderAuditPill();

    const mainContent = document.getElementById("view-content-area");
    if (!mainContent) return;

    if (this.currentView === "batch") {
      this.renderBatchView(mainContent);
    } else if (this.currentView === "faculty") {
      this.renderFacultyView(mainContent);
    } else if (this.currentView === "room") {
      this.renderRoomView(mainContent);
    } else if (this.currentView === "master") {
      this.renderMasterView(mainContent);
    } else if (this.currentView === "management") {
      this.renderManagementView(mainContent);
    }
  }

  // --- Sidebar & Navigation ---
  renderSidebar() {
    const navItems = document.querySelectorAll(".sidebar-nav .nav-item");
    navItems.forEach(item => {
      const view = item.getAttribute("data-view");
      if (view === this.currentView) {
        item.classList.add("active");
      } else {
        item.classList.remove("active");
      }
    });

    const inst = this.ds.getInstitution();
    const instEl = document.getElementById("institution-label");
    if (instEl && inst.name) {
      instEl.textContent = inst.name;
    }
  }

  renderTopNav() {
    const headingTitle = document.getElementById("view-title");
    const headingSubtitle = document.getElementById("view-subtitle");
    const selectorContainer = document.getElementById("dynamic-selector-container");

    if (!selectorContainer) return;

    if (this.currentView === "batch") {
      const currentBatch = this.ds.getBatchById(this.selectedBatchId);
      headingTitle.textContent = "Class Timetable";
      headingSubtitle.textContent = currentBatch ? `${currentBatch.name} (Strength: ${currentBatch.studentCount})` : "Select a batch";

      const batches = this.ds.getBatches();
      selectorContainer.innerHTML = `
        <label class="form-label" style="margin:0; font-size:0.75rem;">Class:</label>
        <select id="select-active-batch" class="form-select" style="padding:0.25rem 0.5rem; font-size:0.85rem;">
          ${batches.map(b => `<option value="${b.id}" ${b.id === this.selectedBatchId ? "selected" : ""}>${b.name}</option>`).join("")}
        </select>
      `;
      document.getElementById("select-active-batch").addEventListener("change", (e) => {
        this.selectedBatchId = e.target.value;
        this.render();
      });

    } else if (this.currentView === "faculty") {
      const currentFac = this.ds.getFacultyById(this.selectedFacultyId);
      headingTitle.textContent = "Faculty Schedule";
      headingSubtitle.textContent = currentFac ? `${currentFac.name} (${currentFac.designation})` : "Select instructor";

      const faculty = this.ds.getFaculty();
      selectorContainer.innerHTML = `
        <label class="form-label" style="margin:0; font-size:0.75rem;">Instructor:</label>
        <select id="select-active-faculty" class="form-select" style="padding:0.25rem 0.5rem; font-size:0.85rem;">
          ${faculty.map(f => `<option value="${f.id}" ${f.id === this.selectedFacultyId ? "selected" : ""}>${f.name}</option>`).join("")}
        </select>
      `;
      document.getElementById("select-active-faculty").addEventListener("change", (e) => {
        this.selectedFacultyId = e.target.value;
        this.render();
      });

    } else if (this.currentView === "room") {
      const currentRoom = this.ds.getRoomById(this.selectedRoomId);
      headingTitle.textContent = "Room & Lab Allocation";
      headingSubtitle.textContent = currentRoom ? `${currentRoom.name} (${currentRoom.building} - Cap: ${currentRoom.capacity})` : "Select room";

      const rooms = this.ds.getRooms();
      selectorContainer.innerHTML = `
        <label class="form-label" style="margin:0; font-size:0.75rem;">Room / Lab:</label>
        <select id="select-active-room" class="form-select" style="padding:0.25rem 0.5rem; font-size:0.85rem;">
          ${rooms.map(r => `<option value="${r.id}" ${r.id === this.selectedRoomId ? "selected" : ""}>${r.name} [${r.type.toUpperCase()}]</option>`).join("")}
        </select>
      `;
      document.getElementById("select-active-room").addEventListener("change", (e) => {
        this.selectedRoomId = e.target.value;
        this.render();
      });

    } else if (this.currentView === "master") {
      headingTitle.textContent = "Master Institution Overview";
      headingSubtitle.textContent = "Bird's eye view across all active academic batches";
      selectorContainer.innerHTML = ``;

    } else if (this.currentView === "management") {
      headingTitle.textContent = "Academic Data Management";
      headingSubtitle.textContent = "Manage courses, professors, classrooms, and student batches";
      selectorContainer.innerHTML = ``;
    }
  }

  renderStats() {
    const timetable = this.ds.getTimetable();
    const batches = this.ds.getBatches();
    const faculty = this.ds.getFaculty();
    const rooms = this.ds.getRooms();
    const settings = this.ds.getSettings();

    // 1. Total scheduled hours
    let totalScheduledHours = 0;
    timetable.forEach(e => {
      totalScheduledHours += (e.duration || 1);
    });

    // 2. Active Batches
    const activeBatchesCount = batches.length;

    // 3. Average faculty workload
    let avgFacultyHours = faculty.length > 0 ? (totalScheduledHours / faculty.length).toFixed(1) : 0;

    // 4. Room utilization %
    // Total available academic slots across week: days * academicPeriods * rooms.length
    const academicPeriodsCount = settings.periods.filter(p => !p.isBreak).length;
    const totalPossibleRoomSlots = settings.days.length * academicPeriodsCount * rooms.length;
    let roomUtilization = totalPossibleRoomSlots > 0 ? Math.round((totalScheduledHours / totalPossibleRoomSlots) * 100) : 0;
    if (roomUtilization > 100) roomUtilization = 100;

    const elTotalSlots = document.getElementById("stat-total-slots");
    const elBatches = document.getElementById("stat-batches");
    const elFacultyWorkload = document.getElementById("stat-workload");
    const elRoomUtil = document.getElementById("stat-room-util");

    if (elTotalSlots) elTotalSlots.textContent = totalScheduledHours;
    if (elBatches) elBatches.textContent = activeBatchesCount;
    if (elFacultyWorkload) elFacultyWorkload.textContent = `${avgFacultyHours} hrs/wk`;
    if (elRoomUtil) elRoomUtil.textContent = `${roomUtilization}%`;
  }

  renderAuditPill() {
    const pill = document.getElementById("conflict-status-pill");
    if (!pill) return;

    const conflicts = this.solver.auditSchedule();
    const count = conflicts.length;

    if (count === 0) {
      pill.className = "status-pill status-clean";
      pill.innerHTML = `<span>✓</span> 0 Clashes (Verified)`;
    } else {
      pill.className = "status-pill status-conflict";
      pill.innerHTML = `<span>⚠️</span> ${count} Conflict${count > 1 ? "s" : ""} Detected`;
    }
  }

  // --- Views ---

  renderBatchView(container) {
    const batch = this.ds.getBatchById(this.selectedBatchId);
    if (!batch) {
      container.innerHTML = `<div class="p-8 text-center text-muted">No batch selected.</div>`;
      return;
    }

    const timetable = this.ds.getTimetable().filter(e => e.batchId === batch.id);
    const settings = this.ds.getSettings();

    container.innerHTML = `
      <div class="timetable-container">
        <div class="timetable-header-panel">
          <div class="timetable-title-meta">
            <h3>${batch.name}</h3>
            <p>Academic Schedule • ${settings.days.length} Working Days • Default Hall: ${this._getRoomName(batch.defaultRoom)}</p>
          </div>
          <div class="navbar-actions">
            <button class="btn btn-secondary btn-sm" id="btn-export-csv">
              <span>📊</span> Export CSV
            </button>
            <button class="btn btn-secondary btn-sm" onclick="window.print()">
              <span>🖨️</span> Print / PDF
            </button>
          </div>
        </div>
        ${this._buildInstituteHeaderHTML(`Class / Batch: ${batch.name}`)}
        <div class="table-responsive">
          ${this._buildTimetableHTML(timetable, { type: "batch", id: batch.id })}
        </div>
        ${this._buildCourseSummaryTableHTML("batch", batch)}
      </div>
    `;

    this._attachGridEvents();
    const csvBtn = document.getElementById("btn-export-csv");
    if (csvBtn) csvBtn.addEventListener("click", () => this.exportCurrentViewCSV("batch", batch));
  }

  renderFacultyView(container) {
    const fac = this.ds.getFacultyById(this.selectedFacultyId);
    if (!fac) {
      container.innerHTML = `<div class="p-8 text-center text-muted">No faculty member selected.</div>`;
      return;
    }

    const timetable = this.ds.getTimetable().filter(e => e.facultyId === fac.id);

    let totalHours = 0;
    timetable.forEach(e => totalHours += (e.duration || 1));

    container.innerHTML = `
      <div class="timetable-container">
        <div class="timetable-header-panel">
          <div class="timetable-title-meta">
            <h3>${fac.name}</h3>
            <p>${fac.designation} • Total Teaching Load: <strong>${totalHours} / ${fac.maxHours || 18} hrs/week</strong> • ${this._formatUnavailableText(fac.unavailableSlots)}</p>
          </div>
          <div class="navbar-actions">
            <button class="btn btn-secondary btn-sm" id="btn-edit-fac-avail">
              <span>🗓️</span> Edit Availability
            </button>
            <button class="btn btn-secondary btn-sm" id="btn-export-csv">
              <span>📊</span> Export CSV
            </button>
            <button class="btn btn-secondary btn-sm" onclick="window.print()">
              <span>🖨️</span> Print / PDF
            </button>
          </div>
        </div>
        ${this._buildInstituteHeaderHTML(`Faculty Name: ${fac.name}`)}
        <div class="table-responsive">
          ${this._buildTimetableHTML(timetable, { type: "faculty", id: fac.id })}
        </div>
        ${this._buildCourseSummaryTableHTML("faculty", fac)}
      </div>
    `;

    this._attachGridEvents();
    const availBtn = document.getElementById("btn-edit-fac-avail");
    if (availBtn) availBtn.addEventListener("click", () => this._openFacultyFormModal(fac));
    const csvBtn = document.getElementById("btn-export-csv");
    if (csvBtn) csvBtn.addEventListener("click", () => this.exportCurrentViewCSV("faculty", fac));
  }

  renderRoomView(container) {
    const room = this.ds.getRoomById(this.selectedRoomId);
    if (!room) {
      container.innerHTML = `<div class="p-8 text-center text-muted">No room selected.</div>`;
      return;
    }

    const timetable = this.ds.getTimetable().filter(e => e.roomId === room.id);

    let bookedPeriods = 0;
    timetable.forEach(e => bookedPeriods += (e.duration || 1));

    container.innerHTML = `
      <div class="timetable-container">
        <div class="timetable-header-panel">
          <div class="timetable-title-meta">
            <h3>${room.name} (${room.type.toUpperCase()})</h3>
            <p>${room.building} • Seating Capacity: ${room.capacity} • Booked Slots: <strong>${bookedPeriods}</strong></p>
          </div>
          <div class="navbar-actions">
            <button class="btn btn-secondary btn-sm" id="btn-export-csv">
              <span>📊</span> Export CSV
            </button>
            <button class="btn btn-secondary btn-sm" onclick="window.print()">
              <span>🖨️</span> Print / PDF
            </button>
          </div>
        </div>
        ${this._buildInstituteHeaderHTML(`Room / Lab: ${room.name}`)}
        <div class="table-responsive">
          ${this._buildTimetableHTML(timetable, { type: "room", id: room.id })}
        </div>
        ${this._buildCourseSummaryTableHTML("room", room)}
      </div>
    `;

    this._attachGridEvents();
    const csvBtn = document.getElementById("btn-export-csv");
    if (csvBtn) csvBtn.addEventListener("click", () => this.exportCurrentViewCSV("room", room));
  }

  renderMasterView(container) {
    const batches = this.ds.getBatches();
    const settings = this.ds.getSettings();
    const allTimetable = this.ds.getTimetable();

    let tabsHTML = batches.map(b => `
      <div style="margin-bottom: 2rem;">
        <div style="margin-bottom: 0.5rem; display: flex; align-items: center; justify-content: space-between;">
          <h4 style="font-weight: 700; color: var(--text-primary);">${b.name}</h4>
          <span style="font-size: 0.8rem; color: var(--text-secondary);">Room: ${this._getRoomName(b.defaultRoom)} | Students: ${b.studentCount}</span>
        </div>
        <div class="timetable-container" style="margin-bottom: 1.5rem;">
          <div class="table-responsive">
            ${this._buildTimetableHTML(allTimetable.filter(e => e.batchId === b.id), { type: "batch", id: b.id })}
          </div>
        </div>
      </div>
    `).join("");

    container.innerHTML = `
      <div>
        <div style="display: flex; justify-content: flex-end; margin-bottom: 1rem;">
          <button class="btn btn-secondary btn-sm" onclick="window.print()">
            <span>🖨️</span> Print Master Schedule
          </button>
        </div>
        ${tabsHTML}
      </div>
    `;

    this._attachGridEvents();
  }

  renderManagementView(container) {
    container.innerHTML = `
      <div class="timetable-container" style="padding: 1.5rem;">
        <div style="display: flex; gap: 0.5rem; border-bottom: 1px solid var(--border); padding-bottom: 1rem; margin-bottom: 1.5rem;">
          <button class="btn ${this.managementTab === "courses" ? "btn-primary" : "btn-secondary"} btn-sm" id="tab-btn-courses">Courses / Subjects</button>
          <button class="btn ${this.managementTab === "faculty" ? "btn-primary" : "btn-secondary"} btn-sm" id="tab-btn-faculty">Faculty Members</button>
          <button class="btn ${this.managementTab === "rooms" ? "btn-primary" : "btn-secondary"} btn-sm" id="tab-btn-rooms">Rooms & Labs</button>
          <button class="btn ${this.managementTab === "batches" ? "btn-primary" : "btn-secondary"} btn-sm" id="tab-btn-batches">Batches / Sections</button>
        </div>
        <div id="management-table-content"></div>
      </div>
    `;

    document.getElementById("tab-btn-courses").addEventListener("click", () => { this.managementTab = "courses"; this.render(); });
    document.getElementById("tab-btn-faculty").addEventListener("click", () => { this.managementTab = "faculty"; this.render(); });
    document.getElementById("tab-btn-rooms").addEventListener("click", () => { this.managementTab = "rooms"; this.render(); });
    document.getElementById("tab-btn-batches").addEventListener("click", () => { this.managementTab = "batches"; this.render(); });

    const tableArea = document.getElementById("management-table-content");
    if (this.managementTab === "courses") this._renderCoursesManagement(tableArea);
    else if (this.managementTab === "faculty") this._renderFacultyManagement(tableArea);
    else if (this.managementTab === "rooms") this._renderRoomsManagement(tableArea);
    else if (this.managementTab === "batches") this._renderBatchesManagement(tableArea);
  }

  // --- Institutional Header & Bottom Summary Table (Matches Reference Sheet) ---

  _buildInstituteHeaderHTML(centerMeta) {
    const inst = this.ds.getInstitution();
    return `
      <div class="institute-sheet-header">
        <div class="institute-sheet-title">${inst.name || "Dr. Ambedkar Institute of Technology"}</div>
        ${inst.subtitle ? `<div class="institute-sheet-subtitle">${inst.subtitle}</div>` : ""}
        ${inst.address ? `<div class="institute-sheet-subtitle">${inst.address}</div>` : ""}
        <div class="institute-sheet-dept">${inst.school || "School of Computer Science and Engineering"}</div>
        <div class="institute-sheet-prog">${inst.programme || "Computer Science and Engineering Programme"}</div>
        <div class="institute-meta-bar">
          <span>W.E.F: ${inst.wefDate || "03/08/2026"}</span>
          <span class="institute-meta-center">${centerMeta}</span>
          <span>Date: ${inst.docDate || "03/08/2026"}</span>
        </div>
      </div>
    `;
  }

  _ordinalSem(sem) {
    const n = Number(sem);
    if (!n) return "-";
    if (n === 1) return "1st";
    if (n === 2) return "2nd";
    if (n === 3) return "3rd";
    return `${n}th`;
  }

  _buildCourseSummaryTableHTML(viewType, entity) {
    const allCourses = this.ds.getCourses();
    const timetable = this.ds.getTimetable();

    let rows = [];

    if (viewType === "batch") {
      const batchCourses = allCourses.filter(c => c.batchId === entity.id);
      rows = batchCourses.map(c => {
        const plannedHours = this.ds.getPlannedHoursForCourse(c);
        const duration = Math.max(1, c.duration || 1);
        const sessions = Math.max(1, Math.round(plannedHours / duration));
        const scheduledHours = timetable
          .filter(t => t.courseId === c.id && t.batchId === entity.id)
          .reduce((acc, t) => acc + (t.duration || 1), 0);

        const hoursFormula = duration > 1
          ? `${sessions} * ${duration} = ${String(plannedHours).padStart(2, "0")}`
          : `1 * ${plannedHours} = ${String(plannedHours).padStart(2, "0")}`;

        return {
          semester: this._ordinalSem(entity.semester),
          courseType: c.courseType || (c.isLab ? "LAB" : "PCC"),
          code: c.code,
          title: c.title,
          hoursFormula,
          plannedHours,
          scheduledHours,
          credits: Number(c.credits ?? 0)
        };
      });
    } else if (viewType === "faculty") {
      const facCourses = allCourses.filter(c => c.facultyId === entity.id);
      // Group matching course code + semester + type (e.g., 3 lab batches of 22CSU701 = 3 * 2 = 06)
      const groups = new Map();
      facCourses.forEach(c => {
        const batch = this.ds.getBatchById(c.batchId);
        const semStr = batch ? this._ordinalSem(batch.semester) : "-";
        const cType = c.courseType || (c.isLab ? "LAB" : "PCC");
        const cleanTitle = (c.title || "").replace(/\s*\([A-Z]\d+\)\s*$/, "");
        const key = `${semStr}__${cType}__${c.code}`;
        const planned = this.ds.getPlannedHoursForCourse(c);
        const duration = Math.max(1, c.duration || 1);
        const scheduled = timetable
          .filter(t => t.courseId === c.id && t.facultyId === entity.id)
          .reduce((acc, t) => acc + (t.duration || 1), 0);

        if (!groups.has(key)) {
          groups.set(key, {
            semester: semStr,
            courseType: cType,
            code: c.code,
            title: cleanTitle,
            batchCount: 1,
            duration,
            plannedHours: planned,
            scheduledHours: scheduled,
            credits: Number(c.credits ?? 0)
          });
        } else {
          const g = groups.get(key);
          g.batchCount += 1;
          g.plannedHours += planned;
          g.scheduledHours += scheduled;
          g.credits += Number(c.credits ?? 0);
        }
      });

      rows = Array.from(groups.values()).map(g => {
        let hoursFormula;
        if (g.duration > 1) {
          const blocks = Math.max(1, Math.round(g.plannedHours / g.duration));
          hoursFormula = `${blocks} * ${g.duration} = ${String(g.plannedHours).padStart(2, "0")}`;
        } else {
          const perBatch = Math.round(g.plannedHours / g.batchCount);
          hoursFormula = `${g.batchCount} * ${perBatch} = ${String(g.plannedHours).padStart(2, "0")}`;
        }
        return {
          semester: g.semester,
          courseType: g.courseType,
          code: g.code,
          title: g.title,
          hoursFormula,
          plannedHours: g.plannedHours,
          scheduledHours: g.scheduledHours,
          credits: g.credits
        };
      });
    } else if (viewType === "room") {
      const roomEntries = timetable.filter(t => t.roomId === entity.id);
      const byCourse = new Map();
      roomEntries.forEach(t => {
        const c = this.ds.getCourseById(t.courseId);
        if (!c) return;
        const batch = this.ds.getBatchById(t.batchId);
        if (!byCourse.has(c.id)) {
          byCourse.set(c.id, {
            semester: batch ? this._ordinalSem(batch.semester) : "-",
            courseType: c.courseType || (c.isLab ? "LAB" : "PCC"),
            code: c.code,
            title: c.title,
            plannedHours: this.ds.getPlannedHoursForCourse(c),
            scheduledHours: t.duration || 1,
            credits: Number(c.credits ?? 0),
            duration: Math.max(1, c.duration || 1)
          });
        } else {
          byCourse.get(c.id).scheduledHours += (t.duration || 1);
        }
      });
      rows = Array.from(byCourse.values()).map(r => ({
        ...r,
        hoursFormula: `${String(r.scheduledHours).padStart(2, "0")} hrs (Plan: ${String(r.plannedHours).padStart(2, "0")})`
      }));
    }

    const totalHours = rows.reduce((sum, r) => sum + (viewType === "room" ? r.scheduledHours : r.plannedHours), 0);
    const totalScheduled = rows.reduce((sum, r) => sum + r.scheduledHours, 0);
    const totalCredits = rows.reduce((sum, r) => sum + r.credits, 0);

    return `
      <div class="course-summary-section">
        <div class="course-summary-heading">
          <h4>Course Load, Weekly Hours &amp; Credits Summary</h4>
          <span>Scheduled: <strong>${totalScheduled}</strong> / Planned: <strong>${totalHours} hrs/week</strong> • Total Units / Credits: <strong>${totalCredits}</strong></span>
        </div>
        <div class="table-responsive">
          <table class="course-summary-table">
            <thead>
              <tr>
                <th>Semester</th>
                <th>Course Type</th>
                <th>Course Code</th>
                <th>Course Title</th>
                <th>No. of Hours / Week</th>
                <th>No. of Units / Credits / Week</th>
              </tr>
            </thead>
            <tbody>
              ${rows.length === 0 ? `
                <tr><td colspan="6" style="color: var(--text-muted); padding: 1rem;">No courses assigned yet.</td></tr>
              ` : rows.map(r => `
                <tr>
                  <td>${r.semester}</td>
                  <td><span class="course-type-badge">${r.courseType}</span></td>
                  <td><strong>${r.code}</strong></td>
                  <td class="text-left">${r.title}</td>
                  <td>
                    <strong>${r.hoursFormula}</strong>
                    ${r.scheduledHours !== r.plannedHours && viewType !== "room" ? `<span style="font-size:0.7rem; color:#b45309; margin-left:4px;">(Sched: ${r.scheduledHours})</span>` : ""}
                  </td>
                  <td><strong>${r.credits > 0 ? r.credits : "-"}</strong></td>
                </tr>
              `).join("")}
              <tr class="summary-total-row">
                <td colspan="4" style="text-align: right; padding-right: 1.25rem;">TOTAL</td>
                <td>${totalHours}</td>
                <td>${totalCredits}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  // --- HTML Timetable Grid Generator ---

  _buildTimetableHTML(entries, viewContext) {
    const settings = this.ds.getSettings();
    const days = settings.days;
    const periods = settings.periods;

    let html = `<table class="timetable-table"><thead><tr><th class="day-header-cell">Day ↓ / Time →</th>`;

    // Period Header Columns
    periods.forEach(p => {
      if (p.isBreak) {
        html += `<th class="break-col"><div style="font-size:0.7rem; color:#64748b;">${p.startTime} - ${p.endTime}</div><div>${p.label}</div></th>`;
      } else {
        html += `<th>
          <div style="font-size:0.72rem; font-weight:600; color:var(--text-secondary);">${p.startTime} – ${p.endTime}</div>
          <div style="font-weight:700; color:var(--text-primary); font-size:0.85rem;">${p.label}</div>
        </th>`;
      }
    });
    html += `</tr></thead><tbody>`;

    // Rows for Days
    days.forEach(day => {
      html += `<tr><td class="day-label-cell">${day}</td>`;

      let skipNext = 0; // For spanning continuous 2-hour labs

      for (let pIdx = 0; pIdx < periods.length; pIdx++) {
        if (skipNext > 0) {
          skipNext--;
          continue;
        }

        const period = periods[pIdx];

        if (period.isBreak) {
          html += `<td class="break-col"><span class="break-indicator">${period.label.toUpperCase()}</span></td>`;
          continue;
        }

        // Find entry starting at this slot
        const entry = entries.find(e => e.day === day && e.periodId === period.id);

        if (entry) {
          const duration = entry.duration || 1;
          const colspan = duration > 1 ? `colspan="${duration}"` : "";
          if (duration > 1) {
            skipNext = duration - 1;
          }

          html += `<td ${colspan} class="slot-cell" data-day="${day}" data-period="${period.id}" data-context="${viewContext.type}">
            ${this._renderClassCard(entry, viewContext)}
          </td>`;
        } else if (viewContext.type === "faculty" && this.ds.isFacultyUnavailable(viewContext.id, day, period.id)) {
          html += `<td class="slot-cell slot-unavailable" data-day="${day}" data-period="${period.id}" data-context="${viewContext.type}">
            <div class="unavailable-slot-cell empty-slot-trigger" data-day="${day}" data-period="${period.id}" title="Faculty cannot take class in this slot">
              <span>🚫 Unavailable</span>
              <small>Cannot take class</small>
            </div>
          </td>`;
        } else {
          html += `<td class="slot-cell" data-day="${day}" data-period="${period.id}" data-context="${viewContext.type}">
            <div class="empty-slot" data-day="${day}" data-period="${period.id}" title="Click to assign class">
              <span>+</span>
            </div>
          </td>`;
        }
      }

      html += `</tr>`;
    });

    html += `</tbody></table>`;
    return html;
  }

  _renderClassCard(entry, viewContext) {
    const course = this.ds.getCourseById(entry.courseId) || { code: "GEN", title: "General Class", color: "#3B82F6" };
    const faculty = this.ds.getFacultyById(entry.facultyId) || { name: "Unassigned", color: "#94a3b8" };
    const room = this.ds.getRoomById(entry.roomId) || { name: "TBA" };
    const batch = this.ds.getBatchById(entry.batchId) || { name: "General" };

    const cardBorderColor = course.color || faculty.color || "#4F46E5";
    const isLab = entry.isLab || course.isLab;

    let subMeta = "";
    if (viewContext.type === "batch") {
      subMeta = `
        <div class="faculty-pill" title="${faculty.name}">
          <span class="faculty-dot" style="background-color: ${faculty.color || "#3b82f6"}"></span>
          <span>${faculty.name}</span>
        </div>
        <div class="room-badge">${room.name}</div>
      `;
    } else if (viewContext.type === "faculty") {
      subMeta = `
        <div class="faculty-pill" title="${batch.name}">
          <span>🎓 ${batch.name}</span>
        </div>
        <div class="room-badge">${room.name}</div>
      `;
    } else if (viewContext.type === "room") {
      subMeta = `
        <div class="faculty-pill" title="${batch.name}">
          <span>🎓 ${batch.name}</span>
        </div>
        <div class="faculty-pill" title="${faculty.name}">
          <span>👨‍🏫 ${faculty.name}</span>
        </div>
      `;
    }

    return `
      <div class="class-card ${isLab ? "is-lab" : ""}" 
           style="border-left-color: ${cardBorderColor};"
           draggable="true" 
           data-entry-id="${entry.id}">
        
        <div class="card-quick-actions">
          <button class="action-icon-btn btn-edit-entry" data-id="${entry.id}" title="Edit Slot">✏️</button>
          <button class="action-icon-btn btn-delete-entry" data-id="${entry.id}" title="Remove Slot">🗑️</button>
        </div>

        <div class="card-top">
          <span class="subject-code" style="color: ${cardBorderColor}; background-color: ${cardBorderColor}18;">${course.code}</span>
          ${isLab ? `<span class="lab-tag">🧪 LAB (${entry.duration || 2}h)</span>` : ""}
        </div>

        <div class="course-title" title="${course.title}">
          ${course.title}
        </div>

        <div class="card-footer">
          ${subMeta}
        </div>
      </div>
    `;
  }

  // --- Attach Grid & Drag Events ---

  _attachGridEvents() {
    // 1. Drag & Drop
    const cards = document.querySelectorAll(".class-card");
    cards.forEach(card => {
      card.addEventListener("dragstart", (e) => {
        this.draggedEntryId = card.getAttribute("data-entry-id");
        card.classList.add("card-dragging");
        e.dataTransfer.setData("text/plain", this.draggedEntryId);
        e.dataTransfer.effectAllowed = "move";
      });

      card.addEventListener("dragend", () => {
        card.classList.remove("card-dragging");
        document.querySelectorAll(".slot-drag-over").forEach(el => el.classList.remove("slot-drag-over"));
      });
    });

    const slots = document.querySelectorAll(".slot-cell");
    slots.forEach(slot => {
      slot.addEventListener("dragover", (e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = "move";
        slot.classList.add("slot-drag-over");
      });

      slot.addEventListener("dragleave", () => {
        slot.classList.remove("slot-drag-over");
      });

      slot.addEventListener("drop", (e) => {
        e.preventDefault();
        slot.classList.remove("slot-drag-over");
        const entryId = e.dataTransfer.getData("text/plain") || this.draggedEntryId;
        if (!entryId) return;

        const targetDay = slot.getAttribute("data-day");
        const targetPeriodId = parseInt(slot.getAttribute("data-period"), 10);
        this.handleMoveOrSwapSlot(entryId, targetDay, targetPeriodId);
      });
    });

    // 2. Click on empty slot to add
    document.querySelectorAll(".empty-slot, .empty-slot-trigger").forEach(el => {
      el.addEventListener("click", () => {
        const day = el.getAttribute("data-day");
        const periodId = parseInt(el.getAttribute("data-period"), 10);
        this.openAssignModal(day, periodId);
      });
    });

    // 3. Edit & Delete quick buttons
    document.querySelectorAll(".btn-edit-entry").forEach(btn => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const id = btn.getAttribute("data-id");
        this.openEditModal(id);
      });
    });

    document.querySelectorAll(".btn-delete-entry").forEach(btn => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const id = btn.getAttribute("data-id");
        if (confirm("Remove this class from timetable?")) {
          this.ds.deleteTimetableEntry(id);
          this.showToast("Slot removed", "info");
          this.render();
        }
      });
    });
  }

  handleMoveOrSwapSlot(entryId, targetDay, targetPeriodId) {
    const entry = this.ds.getTimetable().find(e => e.id === entryId);
    if (!entry) return;

    if (entry.day === targetDay && entry.periodId === targetPeriodId) return;

    // Check if destination slot already has a class
    const existingAtTarget = this.ds.getTimetable().find(e => 
      e.day === targetDay && 
      e.periodId === targetPeriodId && 
      (this.currentView === "batch" ? e.batchId === entry.batchId : true)
    );

    if (existingAtTarget && existingAtTarget.id !== entry.id) {
      // Prompt user to swap
      if (confirm(`Target slot already has "${this._getCourseTitle(existingAtTarget.courseId)}". Swap them?`)) {
        // Swap slots
        const oldDay = entry.day;
        const oldPeriodId = entry.periodId;

        this.ds.updateTimetableEntry(entry.id, { day: targetDay, periodId: targetPeriodId });
        this.ds.updateTimetableEntry(existingAtTarget.id, { day: oldDay, periodId: oldPeriodId });

        // Audit check
        const clash = this.solver.checkSinglePlacementClash(entry);
        if (clash.hasClash) {
          this.showToast(`⚠️ Swapped, but conflict detected: ${clash.conflicts[0].message}`, "warning");
        } else {
          this.showToast("Classes successfully swapped!", "success");
        }
        this.render();
      }
      return;
    }

    // Move to empty target slot
    const updatedEntry = { ...entry, day: targetDay, periodId: targetPeriodId };
    const clashCheck = this.solver.checkSinglePlacementClash(updatedEntry, entry.id);

    this.ds.updateTimetableEntry(entry.id, { day: targetDay, periodId: targetPeriodId });

    if (clashCheck.hasClash) {
      this.showToast(`⚠️ Moved, but clash detected: ${clashCheck.conflicts[0].message}`, "warning");
    } else if (clashCheck.continuousWarning) {
      this.showToast("⚠️ Moved, note: faculty now has continuous back-to-back classes.", "warning");
    } else {
      this.showToast("Slot updated successfully!", "success");
    }
    this.render();
  }

  // --- Modals & Actions ---

  openAssignModal(day, periodId) {
    const modal = document.getElementById("general-modal");
    const title = document.getElementById("modal-title");
    const body = document.getElementById("modal-body");
    const saveBtn = document.getElementById("modal-btn-save");

    const periods = this.ds.getSettings().periods || [];
    const pObj = periods.find(p => p.id === periodId);
    const pLabel = pObj ? `${pObj.label} (${pObj.startTime}–${pObj.endTime})` : `Period ${periodId}`;

    saveBtn.style.display = "inline-flex";
    title.textContent = `Assign Class (${day} - ${pLabel})`;

    const batches = this.ds.getBatches();
    const courses = this.ds.getCourses();
    const faculty = this.ds.getFaculty();
    const rooms = this.ds.getRooms();

    const activeBatch = this.currentView === "batch" ? this.selectedBatchId : (batches[0] ? batches[0].id : "");
    const activeFaculty = this.currentView === "faculty" ? this.selectedFacultyId : null;

    body.innerHTML = `
      <form id="assign-class-form" class="form-grid">
        <div class="form-group">
          <label class="form-label">Batch / Section</label>
          <select id="assign-batch" class="form-select">
            ${batches.map(b => `<option value="${b.id}" ${b.id === activeBatch ? "selected" : ""}>${b.name}</option>`).join("")}
          </select>
        </div>

        <div class="form-group">
          <label class="form-label">Course / Subject</label>
          <select id="assign-course" class="form-select">
            ${courses.map(c => `<option value="${c.id}">${c.code} - ${c.title} (${c.isLab ? "Lab" : "Lecture"})</option>`).join("")}
          </select>
        </div>

        <div class="form-group">
          <label class="form-label">Instructor</label>
          <select id="assign-faculty" class="form-select">
            ${faculty.map(f => `<option value="${f.id}">${f.name}</option>`).join("")}
          </select>
        </div>

        <div class="form-group">
          <label class="form-label">Room / Lab</label>
          <select id="assign-room" class="form-select">
            ${rooms.map(r => `<option value="${r.id}">${r.name} (${r.type} - Cap: ${r.capacity})</option>`).join("")}
          </select>
        </div>

        <div class="form-group">
          <label class="form-label">Duration (Hours)</label>
          <select id="assign-duration" class="form-select">
            <option value="1">1 Period</option>
            <option value="2">2 Continuous Periods (Lab Block)</option>
          </select>
        </div>

        <div class="form-group col-span-2" id="assign-clash-warning" style="display:none; padding: 0.75rem; background: var(--danger-light); border-radius: var(--radius-md); color: var(--danger); font-size: 0.85rem;"></div>
      </form>
    `;

    // Auto-update instructor and room when course changes
    const courseSelect = document.getElementById("assign-course");
    const facultySelect = document.getElementById("assign-faculty");
    const roomSelect = document.getElementById("assign-room");
    const durationSelect = document.getElementById("assign-duration");
    const warningEl = document.getElementById("assign-clash-warning");

    const checkFacultyWarn = () => {
      const fid = facultySelect.value;
      if (this.ds.isFacultyUnavailable(fid, day, periodId)) {
        const fName = this._getFacultyName(fid);
        warningEl.style.display = "block";
        warningEl.textContent = `⚠️ ${fName} has marked ${day} (${pLabel}) as unavailable and cannot take class in this slot.`;
      } else {
        warningEl.style.display = "none";
      }
    };

    const onCourseChange = () => {
      const c = this.ds.getCourseById(courseSelect.value);
      if (c) {
        if (activeFaculty) facultySelect.value = activeFaculty;
        else if (c.facultyId) facultySelect.value = c.facultyId;
        if (c.preferredRoom) roomSelect.value = c.preferredRoom;
        durationSelect.value = String(c.duration || (c.isLab ? 2 : 1));
      }
      checkFacultyWarn();
    };
    courseSelect.addEventListener("change", onCourseChange);
    facultySelect.addEventListener("change", checkFacultyWarn);
    onCourseChange();

    saveBtn.onclick = () => {
      const batchId = document.getElementById("assign-batch").value;
      const courseId = document.getElementById("assign-course").value;
      const facultyId = document.getElementById("assign-faculty").value;
      const roomId = document.getElementById("assign-room").value;
      const duration = parseInt(document.getElementById("assign-duration").value, 10);
      const course = this.ds.getCourseById(courseId);

      const newEntry = {
        batchId,
        courseId,
        facultyId,
        roomId,
        day,
        periodId,
        duration,
        isLab: course ? course.isLab : false
      };

      const clash = this.solver.checkSinglePlacementClash(newEntry);
      if (clash.hasClash) {
        if (!confirm(`Warning: Clash detected:\n${clash.conflicts[0].message}\n\nDo you still want to force assign?`)) {
          return;
        }
      } else if (clash.continuousWarning) {
        if (!confirm(`Note: This gives ${this._getFacultyName(facultyId)} continuous back-to-back classes without a break.\n\nProceed anyway?`)) {
          return;
        }
      }

      this.ds.addTimetableEntry(newEntry);
      this.closeModal();
      this.showToast("Class assigned successfully!", "success");
      this.render();
    };

    modal.classList.add("active");
  }

  openEditModal(entryId) {
    const entry = this.ds.getTimetable().find(e => e.id === entryId);
    if (!entry) return;

    const modal = document.getElementById("general-modal");
    const title = document.getElementById("modal-title");
    const body = document.getElementById("modal-body");
    const saveBtn = document.getElementById("modal-btn-save");

    title.textContent = `Edit Class Slot`;

    const batches = this.ds.getBatches();
    const courses = this.ds.getCourses();
    const faculty = this.ds.getFaculty();
    const rooms = this.ds.getRooms();
    const settings = this.ds.getSettings();

    body.innerHTML = `
      <form id="edit-class-form" class="form-grid">
        <div class="form-group">
          <label class="form-label">Batch</label>
          <select id="edit-batch" class="form-select">
            ${batches.map(b => `<option value="${b.id}" ${b.id === entry.batchId ? "selected" : ""}>${b.name}</option>`).join("")}
          </select>
        </div>

        <div class="form-group">
          <label class="form-label">Course</label>
          <select id="edit-course" class="form-select">
            ${courses.map(c => `<option value="${c.id}" ${c.id === entry.courseId ? "selected" : ""}>${c.code} - ${c.title}</option>`).join("")}
          </select>
        </div>

        <div class="form-group">
          <label class="form-label">Faculty</label>
          <select id="edit-faculty" class="form-select">
            ${faculty.map(f => `<option value="${f.id}" ${f.id === entry.facultyId ? "selected" : ""}>${f.name}</option>`).join("")}
          </select>
        </div>

        <div class="form-group">
          <label class="form-label">Room</label>
          <select id="edit-room" class="form-select">
            ${rooms.map(r => `<option value="${r.id}" ${r.id === entry.roomId ? "selected" : ""}>${r.name}</option>`).join("")}
          </select>
        </div>

        <div class="form-group">
          <label class="form-label">Day</label>
          <select id="edit-day" class="form-select">
            ${settings.days.map(d => `<option value="${d}" ${d === entry.day ? "selected" : ""}>${d}</option>`).join("")}
          </select>
        </div>

        <div class="form-group">
          <label class="form-label">Period</label>
          <select id="edit-period" class="form-select">
            ${settings.periods.filter(p => !p.isBreak).map(p => `<option value="${p.id}" ${p.id === entry.periodId ? "selected" : ""}>${p.label} (${p.startTime})</option>`).join("")}
          </select>
        </div>
      </form>
    `;

    saveBtn.onclick = () => {
      const updated = {
        batchId: document.getElementById("edit-batch").value,
        courseId: document.getElementById("edit-course").value,
        facultyId: document.getElementById("edit-faculty").value,
        roomId: document.getElementById("edit-room").value,
        day: document.getElementById("edit-day").value,
        periodId: parseInt(document.getElementById("edit-period").value, 10)
      };

      this.ds.updateTimetableEntry(entryId, updated);
      this.closeModal();
      this.showToast("Class details updated", "success");
      this.render();
    };

    modal.classList.add("active");
  }

  openAuditModal() {
    const modal = document.getElementById("general-modal");
    const title = document.getElementById("modal-title");
    const body = document.getElementById("modal-body");
    const saveBtn = document.getElementById("modal-btn-save");

    title.textContent = `Timetable Conflict Audit`;
    saveBtn.style.display = "none";

    const conflicts = this.solver.auditSchedule();
    const contCount = typeof this.solver.countContinuousFacultyTransitions === "function"
      ? this.solver.countContinuousFacultyTransitions(this.ds.getTimetable())
      : 0;

    if (conflicts.length === 0) {
      body.innerHTML = `
        <div style="text-align: center; padding: 2rem;">
          <div style="font-size: 3rem; margin-bottom: 0.5rem;">🎉</div>
          <h3 style="font-size: 1.25rem; font-weight: 700; color: var(--success); margin-bottom: 0.25rem;">100% Conflict-Free Schedule!</h3>
          <p style="color: var(--text-secondary); font-size: 0.875rem; margin-bottom: 0.75rem;">
            No teacher overlaps, no room double-bookings, no batch clashes, no unavailable-slot violations, and no break violations across the entire institution.
          </p>
          <div style="display:inline-block; padding: 0.45rem 0.9rem; border-radius: 999px; font-size: 0.8rem; font-weight: 600; background: ${contCount === 0 ? "#ecfdf5; color: #065f46;" : "#fffbeb; color: #92400e;"}">
            ${contCount === 0 ? "✓ Alternating Faculty Classes: 0 continuous back-to-back classes" : `⚠️ ${contCount} continuous back-to-back faculty slot(s) (extreme-case fallback)`}
          </div>
        </div>
      `;
    } else {
      body.innerHTML = `
        <div style="margin-bottom: 1rem;">
          <p style="font-size: 0.9rem; color: var(--text-secondary);">
            Found <strong>${conflicts.length}</strong> conflict${conflicts.length > 1 ? "s" : ""} across the institution:
          </p>
        </div>
        <div style="display: flex; flex-direction: column; gap: 0.75rem; max-height: 50vh; overflow-y: auto;">
          ${conflicts.map(c => `
            <div style="padding: 0.85rem 1rem; border-radius: var(--radius-md); background: ${c.severity === "critical" ? "var(--danger-light)" : "var(--warning-light)"}; border-left: 4px solid ${c.severity === "critical" ? "var(--danger)" : "var(--warning)"};">
              <div style="font-weight: 700; font-size: 0.85rem; color: ${c.severity === "critical" ? "var(--danger)" : "#b45309"}; margin-bottom: 0.25rem;">
                ${c.type.replace(/_/g, " ")}
              </div>
              <div style="font-size: 0.85rem; color: #334155;">
                ${c.message}
              </div>
            </div>
          `).join("")}
        </div>
      `;
    }

    modal.classList.add("active");
  }

  closeModal() {
    const modal = document.getElementById("general-modal");
    const box = document.getElementById("modal-box-container");
    if (box) box.classList.remove("modal-lg");
    if (modal) {
      modal.classList.remove("active");
      const saveBtn = document.getElementById("modal-btn-save");
      if (saveBtn) saveBtn.style.display = "inline-flex";
    }
  }

  // --- CSV Export ---
  exportCurrentViewCSV(viewType, entity) {
    const settings = this.ds.getSettings();
    const days = settings.days;
    const periods = settings.periods;
    const timetable = this.ds.getTimetable();

    let csv = [];
    // Header row
    let header = ["Day", ...periods.map(p => `"${p.label} (${p.startTime}-${p.endTime})"` )];
    csv.push(header.join(","));

    days.forEach(day => {
      let row = [`"${day}"`];
      periods.forEach(period => {
        if (period.isBreak) {
          row.push('"RECESS / BREAK"');
          return;
        }

        let entry = null;
        if (viewType === "batch") {
          entry = timetable.find(e => e.batchId === entity.id && e.day === day && e.periodId === period.id);
        } else if (viewType === "faculty") {
          entry = timetable.find(e => e.facultyId === entity.id && e.day === day && e.periodId === period.id);
        } else if (viewType === "room") {
          entry = timetable.find(e => e.roomId === entity.id && e.day === day && e.periodId === period.id);
        }

        if (entry) {
          const course = this.ds.getCourseById(entry.courseId);
          const fac = this.ds.getFacultyById(entry.facultyId);
          const room = this.ds.getRoomById(entry.roomId);
          const b = this.ds.getBatchById(entry.batchId);

          let cellText = `${course ? course.code : "GEN"}: ${course ? course.title : "Class"}`;
          if (viewType === "batch") cellText += ` (${fac ? fac.name : ""} in ${room ? room.name : ""})`;
          else if (viewType === "faculty") cellText += ` (${b ? b.name : ""} in ${room ? room.name : ""})`;
          else if (viewType === "room") cellText += ` (${b ? b.name : ""} by ${fac ? fac.name : ""})`;

          row.push(`"${cellText.replace(/"/g, '""')}"`);
        } else {
          row.push('""');
        }
      });
      csv.push(row.join(","));
    });

    const csvContent = "data:text/csv;charset=utf-8," + csv.join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `Timetable_${entity.name.replace(/[^a-zA-Z0-9]/g, "_")}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    this.showToast("CSV timetable downloaded!", "success");
  }

  // --- Management Subviews ---
  _renderCoursesManagement(container) {
    const courses = this.ds.getCourses();

    container.innerHTML = `
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1rem;">
        <h4 style="font-weight: 700;">Courses, Credits &amp; Subject Offerings (${courses.length})</h4>
        <button class="btn btn-primary btn-sm" id="btn-add-course">+ Add Course</button>
      </div>
      <div class="data-table-container">
        <table class="data-table">
          <thead>
            <tr>
              <th>Sem</th>
              <th>Type</th>
              <th>Code</th>
              <th>Course Title</th>
              <th>Batch / Class</th>
              <th>Instructor</th>
              <th>Credits</th>
              <th>Hours / Wk</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            ${courses.map(c => {
              const batch = this.ds.getBatchById(c.batchId);
              const plannedHours = this.ds.getPlannedHoursForCourse(c);
              return `
                <tr>
                  <td>${batch ? this._ordinalSem(batch.semester) : "-"}</td>
                  <td><span class="course-type-badge">${c.courseType || (c.isLab ? "LAB" : "PCC")}</span></td>
                  <td><strong>${c.code}</strong></td>
                  <td>${c.title}</td>
                  <td>${this._getBatchName(c.batchId)}</td>
                  <td>${this._getFacultyName(c.facultyId)}</td>
                  <td><strong>${c.credits ?? 3}</strong></td>
                  <td>
                    ${c.isLab ? `<span class="lab-tag">LAB ${plannedHours}h (${c.duration || 2}h blk)</span>` : `${plannedHours} hrs/wk${c.duration > 1 ? ` (${c.duration}h blk)` : ""}`}
                    ${c.autoHoursFromCredits ? `<span style="font-size:0.68rem; color:#059669; display:block;">Auto from credits</span>` : ""}
                  </td>
                  <td style="white-space: nowrap;">
                    <button class="btn btn-secondary btn-sm btn-edit-course" data-id="${c.id}">Edit</button>
                    <button class="btn btn-secondary btn-sm btn-delete-course" data-id="${c.id}">Delete</button>
                  </td>
                </tr>
              `;
            }).join("")}
          </tbody>
        </table>
      </div>
    `;

    document.querySelectorAll(".btn-edit-course").forEach(b => {
      b.addEventListener("click", () => {
        const course = this.ds.getCourseById(b.getAttribute("data-id"));
        if (course) this._openCourseFormModal(course);
      });
    });

    document.querySelectorAll(".btn-delete-course").forEach(b => {
      b.addEventListener("click", () => {
        const id = b.getAttribute("data-id");
        if (confirm("Delete this course and its timetable entries?")) {
          this.ds.deleteCourse(id);
          this.showToast("Course removed", "info");
          this.render();
        }
      });
    });

    document.getElementById("btn-add-course").addEventListener("click", () => this._openCourseFormModal(null));
  }

  _formatUnavailableText(slots) {
    if (!Array.isArray(slots) || slots.length === 0) return "Available all days & sessions";
    const settings = this.ds.getSettings();
    const periods = settings.periods || [];
    const parts = slots.map(s => {
      const shortDay = (s.day || "").slice(0, 3);
      if (s.periodId === null || s.periodId === undefined || s.periodId === "ALL") {
        return `${shortDay} (All Day)`;
      }
      const p = periods.find(x => Number(x.id) === Number(s.periodId));
      return `${shortDay} (${p ? p.label.replace("Session - ", "S") : `P${s.periodId}`})`;
    });
    return `Unavailable: ${parts.join(", ")}`;
  }

  _formatUnavailablePills(slots) {
    if (!Array.isArray(slots) || slots.length === 0) {
      return `<span class="avail-ok-pill">All Slots Available</span>`;
    }
    const settings = this.ds.getSettings();
    const periods = settings.periods || [];
    return slots.map(s => {
      const shortDay = (s.day || "").slice(0, 3);
      if (s.periodId === null || s.periodId === undefined || s.periodId === "ALL") {
        return `<span class="unavail-pill">${shortDay}: All Day</span>`;
      }
      const p = periods.find(x => Number(x.id) === Number(s.periodId));
      return `<span class="unavail-pill">${shortDay}: ${p ? p.label.replace("Session - ", "S") : `P${s.periodId}`}</span>`;
    }).join("");
  }

  _renderFacultyManagement(container) {
    const faculty = this.ds.getFaculty();
    container.innerHTML = `
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1rem;">
        <h4 style="font-weight: 700;">Faculty Members &amp; Availability Constraints (${faculty.length})</h4>
        <button class="btn btn-primary btn-sm" id="btn-add-faculty">+ Add Faculty</button>
      </div>
      <div class="data-table-container">
        <table class="data-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Designation</th>
              <th>Max Hrs / Wk</th>
              <th>Unavailable Days / Sessions (Cannot Take Class)</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            ${faculty.map(f => `
              <tr>
                <td>
                  <strong style="color: ${f.color || "#000"}">${f.name}</strong>
                  <div style="font-size:0.75rem; color:var(--text-muted);">${f.email || "-"}</div>
                </td>
                <td>${f.designation || "Instructor"}</td>
                <td>${f.maxHours || 18} hrs</td>
                <td>${this._formatUnavailablePills(f.unavailableSlots)}</td>
                <td style="white-space: nowrap;">
                  <button class="btn btn-secondary btn-sm btn-edit-faculty" data-id="${f.id}">Edit / Availability</button>
                  <button class="btn btn-secondary btn-sm btn-delete-faculty" data-id="${f.id}">Delete</button>
                </td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>
    `;

    document.querySelectorAll(".btn-edit-faculty").forEach(b => {
      b.addEventListener("click", () => {
        const fac = this.ds.getFacultyById(b.getAttribute("data-id"));
        if (fac) this._openFacultyFormModal(fac);
      });
    });

    document.querySelectorAll(".btn-delete-faculty").forEach(b => {
      b.addEventListener("click", () => {
        const id = b.getAttribute("data-id");
        if (confirm("Delete this faculty member?")) {
          this.ds.deleteFaculty(id);
          this.showToast("Faculty deleted", "info");
          this.render();
        }
      });
    });

    document.getElementById("btn-add-faculty").addEventListener("click", () => this._openFacultyFormModal(null));
  }

  _renderRoomsManagement(container) {
    const rooms = this.ds.getRooms();
    container.innerHTML = `
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1rem;">
        <h4 style="font-weight: 700;">Classrooms & Laboratories (${rooms.length})</h4>
        <button class="btn btn-primary btn-sm" id="btn-add-room">+ Add Room</button>
      </div>
      <div class="data-table-container">
        <table class="data-table">
          <thead>
            <tr>
              <th>Room Identifier</th>
              <th>Building / Wing</th>
              <th>Type</th>
              <th>Capacity</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            ${rooms.map(r => `
              <tr>
                <td><strong>${r.name}</strong></td>
                <td>${r.building || "Campus"}</td>
                <td><span style="text-transform: uppercase; font-size:0.75rem; font-weight:700; padding:0.2rem 0.5rem; border-radius:4px; background:${r.type === "lab" ? "#d1fae5; color:#065f46;" : "#e0e7ff; color:#3730a3;"}">${r.type}</span></td>
                <td>${r.capacity} students</td>
                <td>
                  <button class="btn btn-secondary btn-sm btn-delete-room" data-id="${r.id}">Delete</button>
                </td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>
    `;

    document.querySelectorAll(".btn-delete-room").forEach(b => {
      b.addEventListener("click", () => {
        const id = b.getAttribute("data-id");
        if (confirm("Delete this room?")) {
          this.ds.deleteRoom(id);
          this.showToast("Room deleted", "info");
          this.render();
        }
      });
    });

    document.getElementById("btn-add-room").addEventListener("click", () => this._openAddRoomModal());
  }

  _renderBatchesManagement(container) {
    const batches = this.ds.getBatches();
    container.innerHTML = `
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1rem;">
        <h4 style="font-weight: 700;">Student Batches / Sections (${batches.length})</h4>
        <button class="btn btn-primary btn-sm" id="btn-add-batch">+ Add Batch</button>
      </div>
      <div class="data-table-container">
        <table class="data-table">
          <thead>
            <tr>
              <th>Class Name</th>
              <th>Semester / Section</th>
              <th>Strength</th>
              <th>Default Classroom</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            ${batches.map(b => `
              <tr>
                <td><strong>${b.name}</strong></td>
                <td>Sem ${b.semester} (Sec ${b.section})</td>
                <td>${b.studentCount} students</td>
                <td>${this._getRoomName(b.defaultRoom)}</td>
                <td>
                  <button class="btn btn-secondary btn-sm btn-delete-batch" data-id="${b.id}">Delete</button>
                </td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>
    `;

    document.querySelectorAll(".btn-delete-batch").forEach(b => {
      b.addEventListener("click", () => {
        const id = b.getAttribute("data-id");
        if (confirm("Delete this batch and associated timetable?")) {
          this.ds.deleteBatch(id);
          this.showToast("Batch deleted", "info");
          this.render();
        }
      });
    });

    document.getElementById("btn-add-batch").addEventListener("click", () => this._openAddBatchModal());
  }

  // --- Add / Edit Entity Modals ---
  _openCourseFormModal(existingCourse = null) {
    const modal = document.getElementById("general-modal");
    const title = document.getElementById("modal-title");
    const body = document.getElementById("modal-body");
    const saveBtn = document.getElementById("modal-btn-save");

    const isEdit = Boolean(existingCourse);
    title.textContent = isEdit ? `Edit Course: ${existingCourse.code}` : "Add New Course / Subject";

    const batches = this.ds.getBatches();
    const faculty = this.ds.getFaculty();
    const rooms = this.ds.getRooms();

    const courseTypes = ["IPCC", "PCC", "PEC", "AEC", "OE", "PROJ", "LAB", "MENTORING", "ACTIVITY"];
    const curType = existingCourse ? (existingCourse.courseType || (existingCourse.isLab ? "LAB" : "PCC")) : "PCC";
    const curCredits = existingCourse ? (existingCourse.credits ?? 3) : 3;
    const curAuto = existingCourse ? (existingCourse.autoHoursFromCredits !== false) : true;
    const curDuration = existingCourse ? (existingCourse.duration || 1) : 1;
    const curHours = existingCourse ? (existingCourse.periodsPerWeek ?? 3) : 3;

    body.innerHTML = `
      <form class="form-grid">
        <div class="form-group">
          <label class="form-label">Course Code (e.g., 22CST705B)</label>
          <input type="text" id="new-c-code" class="form-input" required placeholder="22CST705B" value="${existingCourse ? existingCourse.code : ""}">
        </div>
        <div class="form-group">
          <label class="form-label">Course Title</label>
          <input type="text" id="new-c-title" class="form-input" required placeholder="Cyber Forensics" value="${existingCourse ? existingCourse.title : ""}">
        </div>
        <div class="form-group">
          <label class="form-label">Course Type</label>
          <select id="new-c-type" class="form-select">
            ${courseTypes.map(t => `<option value="${t}" ${t === curType ? "selected" : ""}>${t}</option>`).join("")}
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">Delivery Mode</label>
          <select id="new-c-islab" class="form-select">
            <option value="false" ${!(existingCourse && existingCourse.isLab) ? "selected" : ""}>Lecture / Project / Mentoring</option>
            <option value="true" ${(existingCourse && existingCourse.isLab) ? "selected" : ""}>Laboratory / Practical</option>
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">Target Batch / Class</label>
          <select id="new-c-batch" class="form-select">
            ${batches.map(b => `<option value="${b.id}" ${existingCourse && existingCourse.batchId === b.id ? "selected" : ""}>${b.name}</option>`).join("")}
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">Assigned Instructor</label>
          <select id="new-c-faculty" class="form-select">
            ${faculty.map(f => `<option value="${f.id}" ${existingCourse && existingCourse.facultyId === f.id ? "selected" : ""}>${f.name}</option>`).join("")}
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">Credits / Units per Week</label>
          <input type="number" id="new-c-credits" class="form-input" value="${curCredits}" min="0" max="8">
        </div>
        <div class="form-group">
          <label class="form-label">Session Block Duration</label>
          <select id="new-c-duration" class="form-select">
            <option value="1" ${curDuration === 1 ? "selected" : ""}>1 Session (55 min)</option>
            <option value="2" ${curDuration === 2 ? "selected" : ""}>2 Continuous Sessions (Lab/Project)</option>
          </select>
        </div>
        <div class="form-group col-span-2" style="background: #f8fafc; padding: 0.65rem 0.85rem; border-radius: 8px; border: 1px solid var(--border);">
          <label style="display: flex; align-items: center; gap: 0.5rem; font-size: 0.82rem; font-weight: 600; cursor: pointer;">
            <input type="checkbox" id="new-c-auto-hours" ${curAuto ? "checked" : ""}>
            Auto-plan weekly hours from Credits (1 credit = 1h theory or 2h lab/project)
          </label>
        </div>
        <div class="form-group">
          <label class="form-label">No. of Hours / Week</label>
          <input type="number" id="new-c-hours" class="form-input" value="${curHours}" min="1" max="12">
        </div>
        <div class="form-group">
          <label class="form-label">Preferred Room / Lab</label>
          <select id="new-c-room" class="form-select">
            <option value="">Auto-Assign Any Suitable Room</option>
            ${rooms.map(r => `<option value="${r.id}" ${existingCourse && existingCourse.preferredRoom === r.id ? "selected" : ""}>${r.name} (${r.type})</option>`).join("")}
          </select>
        </div>
      </form>
    `;

    const typeEl = document.getElementById("new-c-type");
    const isLabEl = document.getElementById("new-c-islab");
    const creditsEl = document.getElementById("new-c-credits");
    const durationEl = document.getElementById("new-c-duration");
    const autoEl = document.getElementById("new-c-auto-hours");
    const hoursEl = document.getElementById("new-c-hours");

    const syncPlannedHours = () => {
      const cType = typeEl.value;
      const isLab = isLabEl.value === "true";
      const dur = parseInt(durationEl.value, 10) || 1;
      const cred = parseInt(creditsEl.value, 10) || 0;
      hoursEl.disabled = autoEl.checked;
      if (autoEl.checked && cred > 0) {
        const isBlock = isLab || dur >= 2 || ["LAB", "PROJ", "MENTORING"].includes(cType);
        hoursEl.value = isBlock ? cred * 2 : cred;
      }
    };

    typeEl.addEventListener("change", () => {
      if (typeEl.value === "LAB") isLabEl.value = "true";
      if (["LAB", "PROJ", "MENTORING", "ACTIVITY"].includes(typeEl.value)) durationEl.value = "2";
      else durationEl.value = "1";
      syncPlannedHours();
    });
    isLabEl.addEventListener("change", () => {
      if (isLabEl.value === "true") durationEl.value = "2";
      syncPlannedHours();
    });
    creditsEl.addEventListener("input", syncPlannedHours);
    durationEl.addEventListener("change", syncPlannedHours);
    autoEl.addEventListener("change", syncPlannedHours);
    syncPlannedHours();

    saveBtn.onclick = () => {
      const code = document.getElementById("new-c-code").value.trim();
      const cTitle = document.getElementById("new-c-title").value.trim();
      if (!code || !cTitle) {
        alert("Please enter course code and title");
        return;
      }

      const isLab = isLabEl.value === "true";
      const duration = parseInt(durationEl.value, 10) || 1;
      const credits = parseInt(creditsEl.value, 10) || 0;
      const autoHoursFromCredits = autoEl.checked;
      const periodsPerWeek = parseInt(hoursEl.value, 10) || duration;

      const payload = {
        code,
        title: cTitle,
        courseType: typeEl.value,
        batchId: document.getElementById("new-c-batch").value,
        facultyId: document.getElementById("new-c-faculty").value,
        isLab,
        duration,
        credits,
        autoHoursFromCredits,
        periodsPerWeek,
        preferredRoom: document.getElementById("new-c-room").value || null,
        roomType: isLab ? "lab" : "lecture",
        color: existingCourse ? existingCourse.color : (isLab ? "#10B981" : "#4F46E5")
      };

      if (isEdit) {
        this.ds.updateCourse(existingCourse.id, payload);
        this.showToast("Course updated successfully", "success");
      } else {
        this.ds.addCourse(payload);
        this.showToast("Course created successfully", "success");
      }

      this.closeModal();
      this.render();
    };

    modal.classList.add("active");
  }

  _openFacultyFormModal(existingFaculty = null) {
    const modal = document.getElementById("general-modal");
    const box = document.getElementById("modal-box-container");
    const title = document.getElementById("modal-title");
    const body = document.getElementById("modal-body");
    const saveBtn = document.getElementById("modal-btn-save");

    if (box) box.classList.add("modal-lg");

    const isEdit = Boolean(existingFaculty);
    title.textContent = isEdit ? `Edit Faculty & Availability: ${existingFaculty.name}` : "Add Faculty Member & Availability";

    const settings = this.ds.getSettings();
    const days = settings.days || ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
    const academicPeriods = (settings.periods || []).filter(p => !p.isBreak);

    // Clone current unavailable slots into a mutable Set
    const blockedDaySet = new Set();
    const blockedSlotSet = new Set();
    if (existingFaculty && Array.isArray(existingFaculty.unavailableSlots)) {
      existingFaculty.unavailableSlots.forEach(s => {
        if (!s || !s.day) return;
        if (s.periodId === null || s.periodId === undefined || s.periodId === "ALL") {
          blockedDaySet.add(s.day);
        } else {
          blockedSlotSet.add(`${s.day}__${Number(s.periodId)}`);
        }
      });
    }

    body.innerHTML = `
      <form class="form-grid">
        <div class="form-group">
          <label class="form-label">Full Name</label>
          <input type="text" id="new-f-name" class="form-input" placeholder="Mrs. Veena Potdar" required value="${existingFaculty ? existingFaculty.name : ""}">
        </div>
        <div class="form-group">
          <label class="form-label">Designation</label>
          <input type="text" id="new-f-desig" class="form-input" placeholder="Associate Professor" value="${existingFaculty ? (existingFaculty.designation || "") : ""}">
        </div>
        <div class="form-group">
          <label class="form-label">Email</label>
          <input type="email" id="new-f-email" class="form-input" placeholder="faculty@drait.edu.in" value="${existingFaculty ? (existingFaculty.email || "") : ""}">
        </div>
        <div class="form-group">
          <label class="form-label">Max Weekly Hours</label>
          <input type="number" id="new-f-hours" class="form-input" value="${existingFaculty ? (existingFaculty.maxHours || 18) : 20}" min="2" max="40">
        </div>

        <div class="form-group col-span-2">
          <label class="form-label">Days / Sessions Faculty Cannot Take Class (Unavailable Slots)</label>
          <p style="font-size: 0.76rem; color: var(--text-secondary); margin-bottom: 0.4rem;">
            Click any session cell or "All Day" button to mark when this faculty member cannot take a class. Auto-Generate will avoid these slots.
          </p>
          <div class="availability-matrix-wrap">
            <table class="availability-matrix">
              <thead>
                <tr>
                  <th>Day</th>
                  <th>Whole Day</th>
                  ${academicPeriods.map(p => `
                    <th>
                      <div>${p.label.replace("Session - ", "S")}</div>
                      <div style="font-size:0.65rem; font-weight:500;">${p.startTime}</div>
                    </th>
                  `).join("")}
                </tr>
              </thead>
              <tbody>
                ${days.map(day => {
                  const isDayBlocked = blockedDaySet.has(day);
                  return `
                    <tr>
                      <td class="day-name-col">${day}</td>
                      <td>
                        <button type="button" class="avail-day-btn ${isDayBlocked ? "blocked" : ""}" data-day="${day}">
                          ${isDayBlocked ? "Blocked" : "All Day"}
                        </button>
                      </td>
                      ${academicPeriods.map(p => {
                        const isSlotBlocked = isDayBlocked || blockedSlotSet.has(`${day}__${p.id}`);
                        return `
                          <td>
                            <button type="button" class="avail-toggle-btn ${isSlotBlocked ? "blocked" : ""}" data-day="${day}" data-period="${p.id}">
                              ${isSlotBlocked ? "✕ Off" : "✓"}
                            </button>
                          </td>
                        `;
                      }).join("")}
                    </tr>
                  `;
                }).join("")}
              </tbody>
            </table>
          </div>
        </div>
      </form>
    `;

    const refreshMatrixButtons = () => {
      document.querySelectorAll(".avail-day-btn").forEach(btn => {
        const day = btn.getAttribute("data-day");
        const isDayBlocked = blockedDaySet.has(day);
        btn.classList.toggle("blocked", isDayBlocked);
        btn.textContent = isDayBlocked ? "Blocked" : "All Day";
      });
      document.querySelectorAll(".avail-toggle-btn").forEach(btn => {
        const day = btn.getAttribute("data-day");
        const pId = Number(btn.getAttribute("data-period"));
        const isBlocked = blockedDaySet.has(day) || blockedSlotSet.has(`${day}__${pId}`);
        btn.classList.toggle("blocked", isBlocked);
        btn.textContent = isBlocked ? "✕ Off" : "✓";
      });
    };

    document.querySelectorAll(".avail-day-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        const day = btn.getAttribute("data-day");
        if (blockedDaySet.has(day)) {
          blockedDaySet.delete(day);
        } else {
          blockedDaySet.add(day);
          academicPeriods.forEach(p => blockedSlotSet.delete(`${day}__${p.id}`));
        }
        refreshMatrixButtons();
      });
    });

    document.querySelectorAll(".avail-toggle-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        const day = btn.getAttribute("data-day");
        const pId = Number(btn.getAttribute("data-period"));
        if (blockedDaySet.has(day)) {
          // Unblock whole day and keep all other periods blocked except the clicked one
          blockedDaySet.delete(day);
          academicPeriods.forEach(p => {
            if (p.id !== pId) blockedSlotSet.add(`${day}__${p.id}`);
          });
        } else {
          const key = `${day}__${pId}`;
          if (blockedSlotSet.has(key)) blockedSlotSet.delete(key);
          else blockedSlotSet.add(key);
        }
        refreshMatrixButtons();
      });
    });

    saveBtn.onclick = () => {
      const name = document.getElementById("new-f-name").value.trim();
      if (!name) return alert("Please enter faculty name");

      const unavailableSlots = [];
      blockedDaySet.forEach(day => {
        unavailableSlots.push({ day, periodId: null });
      });
      blockedSlotSet.forEach(key => {
        const [day, pIdStr] = key.split("__");
        if (!blockedDaySet.has(day)) {
          unavailableSlots.push({ day, periodId: Number(pIdStr) });
        }
      });

      const colors = ["#2563EB", "#7C3AED", "#059669", "#DB2777", "#D97706", "#4F46E5", "#0D9488", "#DC2626"];
      const payload = {
        name,
        designation: document.getElementById("new-f-desig").value.trim() || "Instructor",
        email: document.getElementById("new-f-email").value.trim(),
        maxHours: parseInt(document.getElementById("new-f-hours").value, 10) || 18,
        color: existingFaculty ? existingFaculty.color : colors[Math.floor(Math.random() * colors.length)],
        unavailableSlots
      };

      if (isEdit) {
        this.ds.updateFaculty(existingFaculty.id, payload);
        this.showToast("Faculty availability & details updated", "success");
      } else {
        this.ds.addFaculty(payload);
        this.showToast("Faculty member added", "success");
      }

      this.closeModal();
      this.render();
    };

    modal.classList.add("active");
  }

  _openAddRoomModal() {
    const modal = document.getElementById("general-modal");
    const title = document.getElementById("modal-title");
    const body = document.getElementById("modal-body");
    const saveBtn = document.getElementById("modal-btn-save");

    title.textContent = "Add Classroom / Lab";
    body.innerHTML = `
      <form class="form-grid">
        <div class="form-group">
          <label class="form-label">Room Identifier / Number</label>
          <input type="text" id="new-r-name" class="form-input" placeholder="LH-301 or Lab 4" required>
        </div>
        <div class="form-group">
          <label class="form-label">Building / Block</label>
          <input type="text" id="new-r-bldg" class="form-input" placeholder="Science Block">
        </div>
        <div class="form-group">
          <label class="form-label">Facility Type</label>
          <select id="new-r-type" class="form-select">
            <option value="lecture">Lecture Hall</option>
            <option value="lab">Computer / Science Lab</option>
            <option value="auditorium">Seminar Hall / Auditorium</option>
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">Seating Capacity</label>
          <input type="number" id="new-r-cap" class="form-input" value="60" min="15" max="300">
        </div>
      </form>
    `;

    saveBtn.onclick = () => {
      const name = document.getElementById("new-r-name").value.trim();
      if (!name) return alert("Please enter room identifier");

      this.ds.addRoom({
        name,
        building: document.getElementById("new-r-bldg").value.trim() || "Main Campus",
        type: document.getElementById("new-r-type").value,
        capacity: parseInt(document.getElementById("new-r-cap").value, 10)
      });

      this.closeModal();
      this.showToast("Room added", "success");
      this.render();
    };

    modal.classList.add("active");
  }

  _openAddBatchModal() {
    const modal = document.getElementById("general-modal");
    const title = document.getElementById("modal-title");
    const body = document.getElementById("modal-body");
    const saveBtn = document.getElementById("modal-btn-save");

    title.textContent = "Add Batch / Section";
    const rooms = this.ds.getRooms();

    body.innerHTML = `
      <form class="form-grid">
        <div class="form-group col-span-2">
          <label class="form-label">Full Batch Name</label>
          <input type="text" id="new-b-name" class="form-input" placeholder="B.Tech CSE - 1st Sem (Sec A)" required>
        </div>
        <div class="form-group">
          <label class="form-label">Semester</label>
          <input type="number" id="new-b-sem" class="form-input" value="1" min="1" max="10">
        </div>
        <div class="form-group">
          <label class="form-label">Section (A/B/C)</label>
          <input type="text" id="new-b-sec" class="form-input" value="A">
        </div>
        <div class="form-group">
          <label class="form-label">Student Count</label>
          <input type="number" id="new-b-count" class="form-input" value="50" min="10" max="200">
        </div>
        <div class="form-group">
          <label class="form-label">Default Classroom</label>
          <select id="new-b-room" class="form-select">
            ${rooms.map(r => `<option value="${r.id}">${r.name}</option>`).join("")}
          </select>
        </div>
      </form>
    `;

    saveBtn.onclick = () => {
      const name = document.getElementById("new-b-name").value.trim();
      if (!name) return alert("Please enter batch name");

      const created = this.ds.addBatch({
        name,
        semester: parseInt(document.getElementById("new-b-sem").value, 10),
        section: document.getElementById("new-b-sec").value.trim(),
        studentCount: parseInt(document.getElementById("new-b-count").value, 10),
        defaultRoom: document.getElementById("new-b-room").value
      });

      this.selectedBatchId = created.id;
      this.closeModal();
      this.showToast("Batch added successfully", "success");
      this.render();
    };

    modal.classList.add("active");
  }

  // --- Helper String Lookups ---
  _getRoomName(id) { const r = this.ds.getRoomById(id); return r ? r.name : "TBA"; }
  _getFacultyName(id) { const f = this.ds.getFacultyById(id); return f ? f.name : "Unassigned"; }
  _getCourseTitle(id) { const c = this.ds.getCourseById(id); return c ? c.title : "Class"; }
  _getBatchName(id) { const b = this.ds.getBatchById(id); return b ? b.name : "Batch"; }

  // --- Toasts ---
  showToast(message, type = "success") {
    const container = document.getElementById("toast-container");
    if (!container) return;

    const toast = document.createElement("div");
    toast.className = `toast toast-${type}`;
    let icon = "✓";
    if (type === "error") icon = "✕";
    if (type === "warning") icon = "⚠️";
    if (type === "info") icon = "ℹ️";

    toast.innerHTML = `<span>${icon}</span> <span>${message}</span>`;
    container.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = "0";
      toast.style.transform = "translateY(10px)";
      toast.style.transition = "all 0.25s ease";
      setTimeout(() => toast.remove(), 250);
    }, 3800);
  }
}
