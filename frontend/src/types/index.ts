export interface User {
  id: number;
  username: string;
  email: string;
  first_name: string;
  last_name: string;
  full_name?: string;
  bio?: string;
  avatar?: string;
  timezone?: string;
  phone?: string;
  date_joined?: string;
  is_superuser?: boolean;
}

export interface AuthTokens {
  access: string;
  refresh: string;
}

export interface Household {
  id: number;
  name: string;
  description?: string;
  logo?: string;
  color: string;
  created_by: number;
  created_by_name?: string;
  member_count?: number;
  current_user_role?: string;
  members?: HouseholdMember[];
  created_at: string;
  updated_at: string;
}

export interface HouseholdMember {
  id: number;
  user_id: number;
  username: string;
  email: string;
  full_name: string;
  avatar?: string;
  role: 'owner' | 'admin' | 'member' | 'viewer';
  joined_at: string;
}

export interface Task {
  id: number;
  household: number;
  household_name?: string;
  title: string;
  description?: string;
  status: TaskStatus;
  priority: TaskPriority;
  assigned_to?: number;
  assigned_to_name?: string;
  assigned_to_details?: { id: number; username: string; full_name: string; avatar?: string };
  created_by: number;
  due_date?: string;
  completed_at?: string;
  estimated_duration?: number;
  position: number;
  tags: string[];
  is_recurring_instance: boolean;
  recurring_rule?: number;
  recurring_instance_of?: number;
  comment_count?: number;
  is_overdue: boolean;
  is_completed: boolean;
  created_at: string;
  updated_at: string;
  blocked_by?: number[];
  comments?: TaskComment[];
}

export type TaskStatus = 'backlog' | 'todo' | 'in_progress' | 'blocked' | 'done' | 'canceled';
export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent';

export interface TaskComment {
  id: number;
  task: number;
  author: number;
  author_name: string;
  content: string;
  created_at: string;
  updated_at: string;
}

export interface RecurringRule {
  id: number;
  household: number;
  title: string;
  description?: string;
  frequency: 'daily' | 'weekly' | 'monthly' | 'yearly' | 'custom';
  interval: number;
  start_date: string;
  end_date?: string;
  max_occurrences?: number;
  priority: TaskPriority;
  assigned_to?: number | null;
  created_by: number;
  is_active: boolean;
  next_due?: string;
  created_at: string;
}

export interface CalendarEvent {
  id: number;
  household: number;
  household_name?: string;
  title: string;
  description?: string;
  location?: string;
  color: string;
  start_time: string;
  end_time: string;
  is_all_day: boolean;
  assigned_to?: number | null;
  assigned_to_name?: string;
  task?: number;
  task_title?: string;
  duration_minutes: number;
  recurrence_rule?: string;
  reminders?: unknown[];
  created_by: number;
  created_at: string;
  updated_at: string;
}

export interface BudgetCategory {
  id: number;
  household: number;
  household_name?: string;
  name: string;
  description?: string;
  color: string;
  monthly_limit: string;
  parent?: number;
  icon?: string;
  is_active: boolean;
  is_system: boolean;
  total_budget?: string;
  current_spending: string;
  remaining_budget?: string;
  percent_used: number;
  subcategory_count?: number;
  created_at: string;
  updated_at: string;
}

export interface BudgetSummary {
  household_id: number;
  month: string;
  year: number;
  total_budget: string;
  total_spending: string;
  remaining: string;
  percent_used: number;
  category_breakdown: BudgetCategory[];
}

export type AccountType = 'checking' | 'savings' | 'credit_card' | 'cash' | 'investment' | 'loan' | 'mortgage' | 'other';

export interface Account {
  id: number;
  household: number;
  household_name?: string;
  name: string;
  account_type: AccountType;
  balance: string;
  credit_limit?: string;
  available_credit?: string;
  utilization?: number;
  color: string;
  icon?: string;
  is_active: boolean;
  is_system: boolean;
  notes?: string;
  created_at: string;
  updated_at: string;
}

export interface AccountSummary {
  household_id: number;
  total_balance: string;
  total_assets: string;
  total_liabilities: string;
  net_worth: string;
  account_count: number;
}

export interface Receipt {
  id: number;
  household: number;
  household_name?: string;
  merchant: string;
  purchase_date: string;
  total_amount: string;
  tax_amount: string;
  tip_amount: string;
  notes?: string;
  paid_by?: number;
  paid_by_name?: string;
  line_items: ReceiptLineItem[];
  category_breakdown: CategoryBreakdown[];
  line_items_total?: string;
  line_items_count?: number;
  balance?: string;
  allocation_balance?: string;
  allocated_total?: string;
  is_deleted: boolean;
  created_at: string;
  updated_at: string;
}

export interface ReceiptLineItem {
  id: number;
  receipt: number;
  category?: number | null;
  category_name?: string;
  category_color?: string;
  name: string;
  quantity: string;
  unit_price: string;
  total_price: string;
  notes?: string;
  created_at: string;
  updated_at?: string;
}

export interface CategoryBreakdown {
  category_id: number | null;
  category_name: string | null;
  category_color: string | null;
  amount: string;
}

export interface ReceiptCategoryAllocation {
  id: number;
  receipt: number;
  category?: number;
  category_name?: string;
  category_color?: string;
  amount: string;
  notes?: string;
  created_at: string;
}

export interface ReceiptComment {
  id: number;
  receipt: number;
  author: number;
  author_name: string;
  author_avatar?: string;
  content: string;
  created_at: string;
  updated_at?: string;
}

export interface ReceiptImage {
  id: number;
  receipt: number;
  image: string;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  ocr_text?: string;
  ocr_confidence?: number;
  error_message?: string;
  created_at: string;
  processed_at?: string;
}

export interface ReceiptTotals {
  monthly: string;
  annual: string;
  total: string;
  count: number;
  unallocated_count?: number;
}

export interface Notification {
  id: number;
  household: number;
  household_name?: string;
  recipient: number;
  sender?: number;
  sender_name?: string;
  notification_type: string;
  title: string;
  message: string;
  link?: string;
  is_read: boolean;
  read_at?: string;
  related_task?: number;
  related_event?: number;
  related_receipt?: number;
  related_category?: number;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface Reminder {
  id: number;
  household: number;
  sender: number;
  sender_name?: string;
  recipients: number[];
  recipient_names: string[];
  message: string;
  related_task?: number;
  related_event?: number;
  related_receipt?: number;
  scheduled_for?: string;
  status: 'pending' | 'sent' | 'canceled' | 'failed';
  sent_at?: string;
  created_at: string;
}

export interface MentionedUser {
  id: number;
  username: string;
  full_name: string;
}

export interface Comment {
  id: number;
  entity_type: string;
  entity_id: number;
  household: number;
  author: number;
  author_name: string;
  author_initials: string;
  parent: number | null;
  content: string;
  mentioned_users: MentionedUser[];
  replies: Comment[];
  reply_count: number;
  created_at: string;
  updated_at: string;
}

export interface PaginatedResponse<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

export interface ApiError {
  error: boolean;
  status_code: number;
  message: string;
  details?: Record<string, unknown>;
}
