
export enum PSStatus {
  AVAILABLE = 'AVAILABLE',
  OCCUPIED = 'OCCUPIED',
  FINISHED = 'FINISHED'
}

export enum RentalType {
  PS_ONLY = 'PS_ONLY',
  PS_TV = 'PS_TV'
}

export interface PSUnit {
  id: number;
  name: string;
  status: PSStatus;
  customerName: string;
  startTime: number | null;
  finishedAt: number | null;
  durationInMinutes: number;
  remainingSeconds: number;
  totalCost: number;
  customHourlyRate?: number;
}

export interface RentalRecord {
  id: string;
  customerName: string;
  address: string; // Added address
  type: RentalType;
  packageName: string;
  startTime: number;
  endTime: number;
  basePrice: number;
  discount: number;
  isCompleted: boolean;
}

export interface HistoryRecord {
  id: string;
  unitName: string;
  customerName: string;
  duration: number;
  cost: number;
  timestamp: number;
  discountApplied?: number;
}

export interface CustomerProfile {
  name: string;
  totalSpend: number;
  sessionsCount: number;
  rentalsCount: number;
}
