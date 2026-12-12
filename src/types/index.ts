export type Priority = 'normal' | 'high';

export interface Task {
  id: string;
  title: string;
  completed: boolean;
  estimateMinutes?: number;
  priority: Priority;
  createdAt: number;
  completedAt?: number;
}

export interface DayRecord {
  date: string; // "YYYY-MM-DD" in local time
  tasks: Task[];
  completedCount: number;
  totalCount: number;
  isComplete: boolean;
}

export type ThemePreference = 'system' | 'light' | 'dark';

export interface UserSettings {
  minTasksForStreak: number;
  theme: ThemePreference;
}

export type SheetColumnType = 'text' | 'link' | 'badge' | 'number';

export interface SheetColumn {
  key: string;
  label: string;
  type: SheetColumnType;
}

export interface SheetRow {
  id: string;
  completed: boolean;
  completedAt?: number;
  cells: Record<string, string>;
}

export interface SheetSection {
  id: string;
  collectionId?: string;
  collectionTitle?: string;
  collectionDescription?: string;
  title: string;
  description?: string;
  sourceFileName: string;
  createdAt: number;
  columns: SheetColumn[];
  rows: SheetRow[];
}

export interface DailyStorageState {
  version: number;
  currentDate: string; // "YYYY-MM-DD"
  todayTasks: Task[];
  history: Record<string, DayRecord>; // date -> DayRecord
  sheets: SheetSection[];
  settings: UserSettings;
  lastActiveDate: string;
}

export type ActiveTab = 'today' | 'sheets' | 'streaks' | 'history';

export interface StreakInfo {
  currentStreak: number;
  longestStreak: number;
  totalCompletedDays: number;
  totalCompletedTasks: number;
  isTodayCompleted: boolean;
}
