import Marketplace from "@/components/marketplace";
import { demoListings, enrichListing, type Listing } from "@/lib/catalog";
import { db } from "@/lib/db";
import type { RowDataPacket } from "mysql2";
export const dynamic = "force-dynamic";
export default async function Page() {
  let listings: Listing[] = demoListings;
  let demo = true;
  if (process.env.DB_NAME) {
    try {
      const [rows] = await db().query<RowDataPacket[]>(
        "SELECT l.*,u.name AS seller,p.id AS catalogId FROM listings l JOIN users u ON u.id=l.seller_id LEFT JOIN prepared_listings p ON p.assigned_listing_id=l.id WHERE l.status='active' ORDER BY l.created_at DESC,l.id DESC",
      );
      const [drafts] = await db().query<RowDataPacket[]>(
        "SELECT -id AS id,title,game,kind,price,stock,description,seller_alias AS seller,theme,image,source_page AS sourcePage,1 AS draft FROM prepared_listings WHERE assigned_listing_id IS NULL ORDER BY prepared_listings.id",
      );
      listings = [...rows, ...drafts].map((listing) =>
        enrichListing(listing as Listing),
      );
      demo = false;
    } catch {
      /* Keep the catalog browsable; order requests still require MySQL. */
    }
  }
  return <Marketplace initialListings={listings} demo={demo} />;
}
