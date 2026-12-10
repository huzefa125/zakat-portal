// Public interface of the admin module.
export { currentAdmin, requireAdmin, type AdminUser } from "./access";
export { dashboardStats } from "./dashboard";
export {
  campaignOptions,
  donationStatuses,
  listDonations,
  PAGE_SIZE,
  parseDonationFilters,
  type DonationFilters,
} from "./donations";
export { LOGIN_LOG_DAYS } from "./login-events";
export {
  ipSummary,
  LIST_PAGE_SIZE,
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
  saveCampaign,
  setCampaignActive,
  type AdminCampaign,
  type AdminCampaignRow,
  type CampaignFieldErrors,
  type SaveCampaignResult,
} from "./campaigns";
