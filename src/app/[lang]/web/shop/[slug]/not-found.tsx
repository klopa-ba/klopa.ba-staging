import NotFound from "@/ui/NotFound";

/** The shop does not exist, is not approved yet or is suspended. Guests are not told which. */
export default function ShopNotFound() {
  return <NotFound text="venue.goneTitle" />;
}
