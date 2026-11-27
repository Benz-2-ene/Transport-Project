/** Role-based access control shared by every API route. Never trust a role sent by the client. */
export type Role =
  | 'customer'
  | 'driver'
  | 'corporate_admin'
  | 'corporate_approver'
  | 'corporate_member'
  | 'super_admin'
  | 'operations_admin'
  | 'finance_admin'
  | 'support_agent'
  | 'compliance_officer'
  | 'marketing_manager'
  | 'risk_analyst'
  | 'system_admin'
  | 'city_manager'
  | 'system';

export type Permission =
  | 'ride:request'
  | 'ride:accept'
  | 'ride:view_any'
  | 'ride:cancel_any'
  | 'driver:approve'
  | 'driver:suspend'
  | 'pricing:configure'
  | 'commission:configure'
  | 'promotion:manage'
  | 'refund:issue'
  | 'payout:approve'
  | 'ledger:view'
  | 'corporate:manage_employees'
  | 'corporate:approve_ride'
  | 'corporate:view_billing'
  | 'support:handle_ticket'
  | 'risk:review'
  | 'audit:view'
  | 'config:approve'
  | 'config:propose'
  | 'integration:manage';

const MATRIX: Record<Role, Permission[]> = {
  customer: ['ride:request'],
  corporate_member: ['ride:request'],
  driver: ['ride:accept'],
  corporate_approver: ['ride:request', 'corporate:approve_ride'],
  corporate_admin: ['ride:request', 'corporate:manage_employees', 'corporate:approve_ride', 'corporate:view_billing'],
  support_agent: ['ride:view_any', 'support:handle_ticket'],
  operations_admin: ['ride:view_any', 'ride:cancel_any', 'driver:approve', 'driver:suspend', 'support:handle_ticket'],
  finance_admin: ['ledger:view', 'refund:issue', 'payout:approve', 'corporate:view_billing', 'config:propose'],
  compliance_officer: ['driver:approve', 'driver:suspend', 'audit:view'],
  marketing_manager: ['promotion:manage'],
  risk_analyst: ['risk:review', 'ride:view_any', 'audit:view'],
  system_admin: ['audit:view', 'config:approve', 'config:propose', 'integration:manage'],
  city_manager: ['ride:view_any', 'pricing:configure', 'driver:approve', 'config:propose'],
  super_admin: [
    'ride:view_any', 'ride:cancel_any', 'driver:approve', 'driver:suspend', 'pricing:configure', 'commission:configure', 'promotion:manage',
    'refund:issue', 'payout:approve', 'ledger:view', 'support:handle_ticket', 'risk:review', 'audit:view', 'config:approve', 'config:propose', 'integration:manage',
  ],
  system: ['ride:view_any'],
};

export function can(role: Role, permission: Permission): boolean {
  return MATRIX[role]?.includes(permission) ?? false;
}

/** Four-eyes rule for financial configuration: the approver must differ from the author. */
export function canApproveConfigChange(approverRole: Role, approverId: string, authorId: string): boolean {
  return approverId !== authorId && can(approverRole, 'config:approve');
}

export const STAFF_ROLES: Role[] = ['super_admin', 'operations_admin', 'finance_admin', 'support_agent', 'compliance_officer', 'marketing_manager', 'risk_analyst', 'system_admin', 'city_manager'];
