export type IdentitySummary = {
  status: "pending" | "approved" | "rejected";
  maskedTckn: string;
  version: number;
  submittedAt: string;
  reviewedAt: string | null;
  reviewNote: string | null;
};
export type IdentityQueueItem = IdentitySummary & {
  userId: number;
  name: string;
  email: string;
};
export type IdentityDetails = {
  userId: number;
  version: number;
  firstName: string;
  lastName: string;
  birthDate: string;
  tckn: string;
};
export const identityLabels = {
  pending: "İnceleme bekliyor",
  approved: "Yönetici onaylı",
  rejected: "Bilgileri güncelle",
};
