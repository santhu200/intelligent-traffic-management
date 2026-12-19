export interface ReportMetadata {
  universityTop: string;
  universityName: string;
  universityLocation: string;
  reportSubtitle: string;
  projectTitle: string;
  degree: string;
  submittedBy: Array<{ name: string; usn: string }>;
  supervisorName: string;
  supervisorRole: string;
  department: string;
  academicYear: string;
  shortHeaderTitle: string;
  footerLeft: string;
}

export const JSS_REPORT_META: ReportMetadata = {
  universityTop: 'JSS MAHAVIDYAPEETHA',
  universityName: 'JSS SCIENCE AND TECHNOLOGY UNIVERSITY',
  universityLocation: 'Mysuru – 570006.',
  reportSubtitle: 'A Soft Computing Project Report on',
  projectTitle: '‘Intelligent Traffic Congestion Management Using Soft Computing’',
  degree: 'MASTER OF COMPUTER APPLICATIONS',
  submittedBy: [
    { name: 'Nithila MB', usn: '01JST25PMC071' },
    { name: 'Santhosh M', usn: '01JST25PMC093' },
    { name: 'Srinivas Kalaskar', usn: '01JST25PMC098' },
  ],
  supervisorName: 'Mrs. Sheela G V',
  supervisorRole: 'Assistant Professor,\nDepartment of Computer Applications',
  department: 'DEPARTMENT OF COMPUTER APPLICATIONS',
  academicYear: '2025-2026',
  shortHeaderTitle: 'Intelligent Traffic Congestion Management Using Soft Computing',
  footerLeft: 'Dept. of Computer Applications, JSS STU, Mysore',
};

export interface TocEntry {
  label: string;
  page: number;
  isChapter?: boolean;
}

export const REPORT_TOC: TocEntry[] = [
  { label: 'CHAPTER 1 : INTRODUCTION', page: 1, isChapter: true },
  { label: '1.1 Introduction', page: 1 },
  { label: '1.2 Problem Statement', page: 2 },
  { label: '1.3 Objectives', page: 3 },
  { label: '1.4 Methodology', page: 4 },
  { label: '1.5 Scope of the Project', page: 5 },
  { label: 'CHAPTER 2 : SYSTEM DESIGN', page: 6, isChapter: true },
  { label: '2.1 Introduction', page: 6 },
  { label: '2.1.1 Traffic Data Collection & Preprocessing Module', page: 7 },
  { label: '2.1.2 ANN Congestion Prediction Module', page: 8 },
  { label: '2.1.3 Mamdani Fuzzy Logic Controller Module', page: 9 },
  { label: '2.1.4 Adaptive Signal Management Module', page: 10 },
  { label: '2.1.5 Four-Way Simulation & SQLite Storage Module', page: 11 },
  { label: '2.2 System Requirements', page: 12 },
  { label: '2.2.1 Hardware Requirements', page: 12 },
  { label: '2.2.2 Software Requirements', page: 12 },
  { label: '2.3 Database & API Endpoint Design', page: 13 },
  { label: 'CHAPTER 3 : IMPLEMENTATION', page: 14, isChapter: true },
  { label: '3.1 Implementation Overview & Architecture', page: 14 },
  { label: '3.2 Modules Implemented', page: 15 },
  { label: '3.3 Source Code', page: 16 },
  { label: '3.3.1 Traffic Dataset Generation (generate_data.py)', page: 16 },
  { label: '3.3.2 ANN Training & StandardScaler Pipeline (train_ann.py)', page: 16 },
  { label: '3.3.3 Mamdani Fuzzy Logic Controller (fuzzy_controller.py)', page: 17 },
  { label: '3.3.4 Adaptive Signal & Starvation Guard (signal_controller.py)', page: 18 },
  { label: '3.3.5 Traffic Simulator Logic (simulator.py)', page: 19 },
  { label: '3.3.6 SQLite Persistence, Flask Routes & Tests', page: 20 },
  { label: 'CHAPTER 4 : RESULTS', page: 21, isChapter: true },
  { label: '4.1 Experimental Setup & Quantitative Evaluation', page: 21 },
  { label: '4.1.1 Application Output Snapshots (Figures 4.1.1 – 4.1.6)', page: 22 },
  { label: '4.2 Discussion of Results', page: 25 },
  { label: '4.3 Conclusion & Future Enhancements', page: 26 },
  { label: 'REFERENCES', page: 27, isChapter: true },
];

export interface ListOfFigureEntry {
  figNo: string;
  title: string;
  page: number;
}

export const REPORT_FIGURES: ListOfFigureEntry[] = [
  { figNo: 'Figure 1.4', title: 'Soft Computing Methodology Pipeline', page: 4 },
  { figNo: 'Figure 2.1', title: 'High-Level Overview of the Proposed System', page: 6 },
  { figNo: 'Figure 2.1.1', title: 'Traffic Data Collection & Preprocessing Module', page: 7 },
  { figNo: 'Figure 2.1.2', title: 'ANN Congestion Prediction Module', page: 8 },
  { figNo: 'Figure 2.1.3', title: 'Mamdani Fuzzy Logic Controller Module', page: 9 },
  { figNo: 'Figure 2.1.4', title: 'Adaptive Traffic Signal Management Module', page: 10 },
  { figNo: 'Figure 2.1.5', title: 'Four-Way Simulation & SQLite Storage Module', page: 11 },
  { figNo: 'Figure 3.1', title: 'Layered System Architecture', page: 14 },
  { figNo: 'Figure 4.1.1', title: 'Live Four-Way Traffic Junction Dashboard', page: 22 },
  { figNo: 'Figure 4.1.2', title: 'Real-Time Queue Telemetry & Approach Matrix', page: 22 },
  { figNo: 'Figure 4.1.3', title: 'ANN Training Loss Curve & Confusion Matrix', page: 23 },
  { figNo: 'Figure 4.1.4', title: 'Mamdani Fuzzy Membership & Centroid Defuzzification', page: 23 },
  { figNo: 'Figure 4.1.5', title: 'Fixed-Time vs. ANN + Fuzzy Adaptive Benchmark', page: 24 },
  { figNo: 'Figure 4.1.6', title: 'Cycle History Log & Responsive Mobile View', page: 24 },
];
