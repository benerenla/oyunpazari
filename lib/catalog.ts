import preparedListings from "../database/prepared-listings.json";
import sellerProfiles from "../database/seller-profiles.json";
const profileAvatars = sellerProfiles as Record<string, { avatar: string }>;
export type Listing = {
  id: number;
  title: string;
  game: string;
  kind: string;
  price: number;
  seller: string;
  stock: number;
  description: string;
  theme: string;
  status?: string;
  image?: string;
  sourcePage?: string;
  draft?: boolean;
  auto_delivery?: number;
  available_codes?: number;
  catalogId?: number;
  managed?: boolean;
  features?: { label: string; value: string }[];
  reviewCount?: number;
  created_at?: string | Date;
  sellerAvatar?: string;
};
export const games = [
  "Valorant",
  "League of Legends",
  "PUBG Mobile",
  "Steam",
  "Knight Online",
  "Metin2",
  "Roblox",
  "World of Warcraft",
  "Discord",
];
export const kinds = ["E-Pin", "Oyun Hesabı", "Oyun Parası"];
export const demoListings: Listing[] = preparedListings.map((listing) => ({
  ...listing,
  draft: false,
  managed: true,
  catalogId: listing.id,
  sellerAvatar: profileAvatars[listing.seller.toLowerCase()]?.avatar,
}));
export function enrichListing(listing: Listing): Listing {
  const catalog = preparedListings.find(
    (item) => item.id === listing.catalogId,
  );
  return catalog
    ? {
        ...catalog,
        ...listing,
        draft: false,
        managed: true,
        sellerAvatar:
          catalog.seller.toLowerCase() === listing.seller.toLowerCase()
            ? profileAvatars[catalog.seller.toLowerCase()]?.avatar
            : undefined,
      }
    : listing;
}
export const money = (value: number) =>
  new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY" }).format(
    value,
  );
export function themeFor(game: string) {
  return demoListings.find((l) => l.game === game)?.theme || "steam";
}
