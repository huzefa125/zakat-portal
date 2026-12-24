// Public interface of the admin module.
export {
  can,
  currentAdmin,
  isOwnOrganization,
  OWN_ORGANIZATION,
  requireAdmin,
  type AdminUser,
  type Need,
} from "./access";
export {
  ALL_PERMISSIONS,
  cleanPermissions,
  PERMISSION_AREAS,
  type Permission,
} from "./permissions";
export {
  deleteRole,
  getRole,
  listRoles,
  roleChoices,
  saveRole,
  setUserRole,
  type RoleDetail,
  type RoleResult,
} from "./roles";
export { categoryTotals, dashboardStats, fundTotals } from "./dashboard";
export { FUND_LABELS, FUNDS, fundOf, type Fund } from "./funds";
export {
  campaignOptions,
  donationStatuses,
  listDonations,
  DONATION_SORTS,
  parseDonationFilters,
  type DonationFilters,
} from "./donations";
export { LOGIN_LOG_DAYS, recordLogin } from "./login-events";
export {
  audit,
  AUDIT_ACTIONS,
  AUDIT_SORTS,
  listAudit,
  parseAuditFilters,
  type AuditAction,
  type AuditFilters,
} from "./audit";
export {
  ipSummary,
  USER_SORTS,
  listLogins,
  listUsers,
  loginStats,
  parseLoginFilters,
  parseUserFilters,
  revokeAllUserSessions,
  revokeUserSession,
  userDetail,
  type LoginFilters,
  type UserDetail,
  type UserFilters,
} from "./users";
export {
  campaignFromForm,
  deleteCampaign,
  getAdminCampaign,
  listAdminCampaigns,
  parseCampaignFilters,
  CAMPAIGN_SORTS,
  type CampaignFilters,
  saveCampaign,
  uploadCampaignPhoto,
  setCampaignActive,
  type AdminCampaign,
  type AdminCampaignRow,
  type CampaignFieldErrors,
  type SaveCampaignResult,
} from "./campaigns";
export { addUser, resendInvite, type AddUserState } from "./invites";
export {
  campaignTypeChoices,
  deleteCampaignType,
  getCampaignType,
  listCampaignTypes,
  saveCampaignType,
  setCampaignTypeActive,
  type AdminCampaignType,
  type CampaignTypeErrors,
} from "./campaign-types";
export { feeSettings, saveFeeSettings } from "./settings";
