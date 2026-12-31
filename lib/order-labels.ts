export const stageLabels: Record<string, string> = {
  waiting_seller: "Satıcı teslim onayı bekleniyor",
  waiting_buyer: "Müşteri onayı bekleniyor",
  confirmed: "Onaylandı · IBAN ödemesi bekliyor",
  paid: "Banka transferi kaydedildi",
  disputed: "Sorun bildirildi · ödeme durduruldu",
  refunded: "Alıcıya iade edildi",
};
export const payoutLabels: Record<string, string> = {
  awaiting_bank: "Satıcının IBAN bilgisi bekleniyor",
  awaiting_buyer: "Müşteri onayı bekleniyor",
  queued: "Banka ödemesi bekliyor",
  blocked: "Ödeme durduruldu",
  paid: "Transfer kaydedildi",
  cancelled: "İptal edildi",
};
export function formatDate(value: string | null | undefined) {
  return value
    ? new Date(value).toLocaleString("tr-TR", {
        timeZone: "Europe/Istanbul",
        dateStyle: "short",
        timeStyle: "short",
      })
    : "—";
}
