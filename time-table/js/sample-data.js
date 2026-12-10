/**
 * Dr. Ambedkar Institute of Technology - School of CSE Timetable Dataset
 * Matches institutional session timings, breaks, credits, and faculty availability
 */

const SAMPLE_UNIVERSITY_DATA = {
  institution: {
    name: "Dr. Ambedkar Institute of Technology",
    subtitle: "(An Autonomous Institution, Aided by Government of Karnataka, Affiliated to Visvesvaraya Technological University, Belagavi)",
    address: "Near JnanaBharathi Campus, Mallathahalli, Bengaluru - 560 056",
    school: "School of Computer Science and Engineering",
    programme: "Computer Science and Engineering Programme",
    wefDate: "03/08/2026",
    docDate: "03/08/2026",
    term: "Odd Semester 2026-2027 (W.E.F: 03/08/2026)",
    departmentDefault: "dept_cse"
  },
  settings: {
    days: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
    periods: [
      { id: 1, label: "Session - 1", startTime: "09:00", endTime: "09:55", isBreak: false },
      { id: 2, label: "Session - 2", startTime: "09:55", endTime: "10:50", isBreak: false },
      { id: 3, label: "Tea Break", startTime: "10:50", endTime: "11:10", isBreak: true },
      { id: 4, label: "Session - 3", startTime: "11:10", endTime: "12:05", isBreak: false },
      { id: 5, label: "Session - 4", startTime: "12:05", endTime: "01:00", isBreak: false },
      { id: 6, label: "Lunch Break", startTime: "01:00", endTime: "01:45", isBreak: true },
      { id: 7, label: "Session - 5", startTime: "01:45", endTime: "02:40", isBreak: false },
      { id: 8, label: "Session - 6", startTime: "02:40", endTime: "03:35", isBreak: false },
      { id: 9, label: "Session - 7", startTime: "03:35", endTime: "04:30", isBreak: false }
    ],
    maxDailyLecturesPerBatch: 6,
    maxConsecutiveLecturesPerTeacher: 1,
    preventContinuousFaculty: true
  },
  departments: [
    { id: "dept_cse", name: "School of Computer Science and Engineering", code: "CSE" },
    { id: "dept_aiml", name: "Artificial Intelligence & Machine Learning", code: "AIML" },
    { id: "dept_ise", name: "Information Science & Engineering", code: "ISE" }
  ],
  rooms: [
    { id: "room_c107", name: "C107", building: "CSE Block", capacity: 65, type: "lecture" },
    { id: "room_c108", name: "C108", building: "CSE Block", capacity: 65, type: "lecture" },
    { id: "room_c201", name: "C201", building: "CSE Block", capacity: 65, type: "lecture" },
    { id: "room_c202", name: "C202", building: "CSE Block", capacity: 65, type: "lecture" },
    { id: "lab_c320", name: "C320 (AIOT Lab)", building: "CSE Labs", capacity: 65, type: "lab" },
    { id: "lab_c321", name: "C321 (DBMS Lab)", building: "CSE Labs", capacity: 65, type: "lab" },
    { id: "lab_c322", name: "C322 (Cyber Lab)", building: "CSE Labs", capacity: 65, type: "lab" },
    { id: "hall_c401", name: "C401 (Project Hall)", building: "CSE Block", capacity: 120, type: "auditorium" }
  ],
  faculty: [
    {
      id: "fac_vp",
      name: "Mrs. Veena Potdar",
      designation: "Associate Professor",
      dept: "dept_cse",
      email: "veena.potdar@drait.edu.in",
      maxHours: 26,
      color: "#2563EB",
      unavailableSlots: [
        { day: "Monday", periodId: 1 },
        { day: "Friday", periodId: 1 }
      ]
    },
    {
      id: "fac_ssb",
      name: "Prof. S. S. B.",
      designation: "Assistant Professor",
      dept: "dept_cse",
      email: "ssb@drait.edu.in",
      maxHours: 20,
      color: "#7C3AED",
      unavailableSlots: []
    },
    {
      id: "fac_rm",
      name: "Dr. Rajeshwari M.",
      designation: "Professor",
      dept: "dept_cse",
      email: "rajeshwari@drait.edu.in",
      maxHours: 18,
      color: "#059669",
      unavailableSlots: [
        { day: "Saturday", periodId: null }
      ]
    },
    {
      id: "fac_kk",
      name: "Prof. Kiran Kumar",
      designation: "Assistant Professor",
      dept: "dept_cse",
      email: "kirankumar@drait.edu.in",
      maxHours: 18,
      color: "#DB2777",
      unavailableSlots: []
    },
    {
      id: "fac_ak",
      name: "Dr. Anil Kumar",
      designation: "Associate Professor",
      dept: "dept_cse",
      email: "anilkumar@drait.edu.in",
      maxHours: 18,
      color: "#D97706",
      unavailableSlots: []
    },
    {
      id: "fac_pn",
      name: "Prof. Priya N.",
      designation: "Assistant Professor",
      dept: "dept_cse",
      email: "priyan@drait.edu.in",
      maxHours: 18,
      color: "#0D9488",
      unavailableSlots: []
    }
  ],
  batches: [
    { id: "batch_cs_5c", name: "B.E. CSE - 5th Sem (Sec C)", dept: "dept_cse", semester: 5, section: "C", studentCount: 60, defaultRoom: "room_c107" },
    { id: "batch_cs_7a", name: "B.E. CSE - 7th Sem (Sec A)", dept: "dept_cse", semester: 7, section: "A", studentCount: 60, defaultRoom: "room_c201" },
    { id: "batch_cs_7b", name: "B.E. CSE - 7th Sem (Sec B)", dept: "dept_cse", semester: 7, section: "B", studentCount: 60, defaultRoom: "room_c202" },
    { id: "batch_cs_7c", name: "B.E. CSE - 7th Sem (Sec C)", dept: "dept_cse", semester: 7, section: "C", studentCount: 58, defaultRoom: "room_c108" }
  ],
  courses: [
    // --- 5th Sem CSE (Sec C) ---
    { id: "course_rmt507", batchId: "batch_cs_5c", code: "RMT507", title: "Research Methodology and IPR", courseType: "AEC", credits: 3, autoHoursFromCredits: false, facultyId: "fac_vp", periodsPerWeek: 4, isLab: false, duration: 1, roomType: "lecture", preferredRoom: "room_c107", color: "#2563EB" },
    { id: "course_csm506", batchId: "batch_cs_5c", code: "CSM506", title: "Mini Project", courseType: "PROJ", credits: 2, autoHoursFromCredits: true, facultyId: "fac_vp", periodsPerWeek: 4, isLab: false, duration: 2, roomType: "lecture", preferredRoom: "room_c107", color: "#7C3AED" },
    { id: "course_dbms_5c", batchId: "batch_cs_5c", code: "22CSU501", title: "Database Management Systems", courseType: "PCC", credits: 4, autoHoursFromCredits: true, facultyId: "fac_rm", periodsPerWeek: 4, isLab: false, duration: 1, roomType: "lecture", preferredRoom: "room_c107", color: "#059669" },
    { id: "course_cn_5c", batchId: "batch_cs_5c", code: "22CSU502", title: "Computer Networks", courseType: "PCC", credits: 4, autoHoursFromCredits: true, facultyId: "fac_kk", periodsPerWeek: 4, isLab: false, duration: 1, roomType: "lecture", preferredRoom: "room_c107", color: "#DB2777" },
    { id: "course_dbmslab_5c", batchId: "batch_cs_5c", code: "22CSU501L", title: "DBMS & SQL Laboratory", courseType: "LAB", credits: 1, autoHoursFromCredits: true, facultyId: "fac_rm", periodsPerWeek: 2, isLab: true, duration: 2, roomType: "lab", preferredRoom: "lab_c321", color: "#0D9488" },
    { id: "course_ment_5c", batchId: "batch_cs_5c", code: "MENT501", title: "Mentoring", courseType: "MENTORING", credits: 1, autoHoursFromCredits: true, facultyId: "fac_vp", periodsPerWeek: 2, isLab: false, duration: 2, roomType: "lecture", preferredRoom: "room_c107", color: "#F59E0B" },
    { id: "course_nss_5c", batchId: "batch_cs_5c", code: "NSS501", title: "NSS / C-Project / Self-Study / Other Dept. Activities", courseType: "ACTIVITY", credits: 0, autoHoursFromCredits: false, facultyId: "fac_ssb", periodsPerWeek: 4, isLab: false, duration: 2, roomType: "lecture", preferredRoom: "room_c107", color: "#64748B" },

    // --- 7th Sem CSE (Sec A) ---
    { id: "course_cf_7a", batchId: "batch_cs_7a", code: "22CST705B", title: "Cyber Forensics", courseType: "IPCC", credits: 3, autoHoursFromCredits: true, facultyId: "fac_ak", periodsPerWeek: 3, isLab: false, duration: 1, roomType: "lecture", preferredRoom: "room_c201", color: "#D97706" },
    { id: "course_aiot_7a", batchId: "batch_cs_7a", code: "22CSU701", title: "Applied Internet of Things Lab (B1)", courseType: "IPCC", credits: 1, autoHoursFromCredits: true, facultyId: "fac_vp", periodsPerWeek: 2, isLab: true, duration: 2, roomType: "lab", preferredRoom: "lab_c320", color: "#2563EB" },
    { id: "course_proj_7a", batchId: "batch_cs_7a", code: "22CSP706", title: "Project Work", courseType: "PROJ", credits: 2, autoHoursFromCredits: true, facultyId: "fac_vp", periodsPerWeek: 4, isLab: false, duration: 2, roomType: "lecture", preferredRoom: "room_c201", color: "#4F46E5" },
    { id: "course_oed_7a", batchId: "batch_cs_7a", code: "OEDBMS", title: "OE (DBMS)", courseType: "OE", credits: 3, autoHoursFromCredits: true, facultyId: "fac_vp", periodsPerWeek: 3, isLab: false, duration: 1, roomType: "lecture", preferredRoom: "room_c201", color: "#EC4899" },
    { id: "course_bda_7a", batchId: "batch_cs_7a", code: "22CST701", title: "Big Data Analytics", courseType: "PCC", credits: 4, autoHoursFromCredits: true, facultyId: "fac_pn", periodsPerWeek: 4, isLab: false, duration: 1, roomType: "lecture", preferredRoom: "room_c201", color: "#0D9488" },

    // --- 7th Sem CSE (Sec B) ---
    { id: "course_cf_7b", batchId: "batch_cs_7b", code: "22CST705B", title: "Cyber Forensics", courseType: "IPCC", credits: 3, autoHoursFromCredits: true, facultyId: "fac_ak", periodsPerWeek: 3, isLab: false, duration: 1, roomType: "lecture", preferredRoom: "room_c202", color: "#D97706" },
    { id: "course_aiot_7b", batchId: "batch_cs_7b", code: "22CSU701", title: "Applied Internet of Things Lab (B3)", courseType: "IPCC", credits: 1, autoHoursFromCredits: true, facultyId: "fac_vp", periodsPerWeek: 2, isLab: true, duration: 2, roomType: "lab", preferredRoom: "lab_c320", color: "#2563EB" },
    { id: "course_proj_7b", batchId: "batch_cs_7b", code: "22CSP706", title: "Project Work", courseType: "PROJ", credits: 2, autoHoursFromCredits: true, facultyId: "fac_ssb", periodsPerWeek: 4, isLab: false, duration: 2, roomType: "lecture", preferredRoom: "room_c202", color: "#4F46E5" },
    { id: "course_bda_7b", batchId: "batch_cs_7b", code: "22CST701", title: "Big Data Analytics", courseType: "PCC", credits: 4, autoHoursFromCredits: true, facultyId: "fac_pn", periodsPerWeek: 4, isLab: false, duration: 1, roomType: "lecture", preferredRoom: "room_c202", color: "#0D9488" },
    { id: "course_cs_7b", batchId: "batch_cs_7b", code: "22CST702", title: "Cloud Security", courseType: "PEC", credits: 3, autoHoursFromCredits: true, facultyId: "fac_kk", periodsPerWeek: 3, isLab: false, duration: 1, roomType: "lecture", preferredRoom: "room_c202", color: "#DB2777" },

    // --- 7th Sem CSE (Sec C) ---
    { id: "course_aiot_7c", batchId: "batch_cs_7c", code: "22CSU701", title: "Applied Internet of Things Lab (A3)", courseType: "IPCC", credits: 1, autoHoursFromCredits: true, facultyId: "fac_vp", periodsPerWeek: 2, isLab: true, duration: 2, roomType: "lab", preferredRoom: "lab_c320", color: "#2563EB" },
    { id: "course_cf_7c", batchId: "batch_cs_7c", code: "22CST705B", title: "Cyber Forensics", courseType: "IPCC", credits: 3, autoHoursFromCredits: true, facultyId: "fac_rm", periodsPerWeek: 3, isLab: false, duration: 1, roomType: "lecture", preferredRoom: "room_c108", color: "#059669" },
    { id: "course_bda_7c", batchId: "batch_cs_7c", code: "22CST701", title: "Big Data Analytics", courseType: "PCC", credits: 4, autoHoursFromCredits: true, facultyId: "fac_pn", periodsPerWeek: 4, isLab: false, duration: 1, roomType: "lecture", preferredRoom: "room_c108", color: "#0D9488" },
    { id: "course_proj_7c", batchId: "batch_cs_7c", code: "22CSP706", title: "Project Work", courseType: "PROJ", credits: 2, autoHoursFromCredits: true, facultyId: "fac_ssb", periodsPerWeek: 4, isLab: false, duration: 2, roomType: "lecture", preferredRoom: "room_c108", color: "#4F46E5" }
  ]
};

if (typeof globalThis !== "undefined") {
  globalThis.SAMPLE_UNIVERSITY_DATA = SAMPLE_UNIVERSITY_DATA;
}
