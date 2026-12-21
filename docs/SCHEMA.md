# Tables and columns

Written by `npm run db:generate` from the migrations. Do not change by hand.

## admin_seen

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `user_id` | uuid | no | PRIMARY KEY (user_id); FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE |  |
| `seen_at` | timestamp with time zone | no |  |  |

Who may do what: admin moves the own mark (UPDATE, app_member); admin sets the own mark (INSERT, app_member); own mark (SELECT, app_member).

## applications

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `id` | uuid | no | PRIMARY KEY (id) |  |
| `status` | text | no | CHECK ((status = ANY (ARRAY['new'::text, 'accepted'::text, 'rejected'::text]))) |  |
| `name` | text | no | CHECK (((length(TRIM(BOTH FROM name)) >= 2) AND (length(TRIM(BOTH FROM name)) <= 60))) |  |
| `owner` | text | no | CHECK (((length(TRIM(BOTH FROM owner)) >= 2) AND (length(TRIM(BOTH FROM owner)) <= 60))) |  |
| `company` | text | no | CHECK ((length(company) <= 80)) |  |
| `phone` | text | no | CHECK ((length(phone) <= 20)) |  |
| `address` | text | no | CHECK ((length(address) <= 100)) |  |
| `city_id` | text | no | FOREIGN KEY (city_id) REFERENCES cities(id) |  |
| `description` | text | no | CHECK ((length(description) <= 300)) |  |
| `types` | text[] | no | CHECK (((cardinality(types) >= 1) AND (cardinality(types) <= 5))) |  |
| `services` | text[] | no | CHECK (((cardinality(services) >= 1) AND (services <@ ARRAY['menu'::text, 'reservations'::text, 'tables'::text, 'pickup'::text, 'delivery'::text]))) |  |
| `listed` | boolean | no |  |  |
| `branch_id` | uuid | yes | FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE SET NULL | The shop that Admin made from it. |
| `created_at` | timestamp with time zone | no |  |  |
| `decided_at` | timestamp with time zone | yes |  |  |

Who may do what: admin decides on applications (UPDATE, app_member); admin deletes decided applications (DELETE, app_member); admin reads applications (SELECT, app_member).

## audit_log

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `id` | uuid | no | PRIMARY KEY (id) |  |
| `at` | timestamp with time zone | no |  |  |
| `user_id` | uuid | no | FOREIGN KEY (user_id) REFERENCES users(id) |  |
| `business_id` | uuid | yes | FOREIGN KEY (branch_id, business_id) REFERENCES branches(id, business_id); FOREIGN KEY (business_id) REFERENCES businesses(id) |  |
| `action` | text | no |  |  |
| `details` | jsonb | no |  |  |
| `branch_id` | uuid | yes | FOREIGN KEY (branch_id, business_id) REFERENCES branches(id, business_id) |  |

Who may do what: owner and admin read the log (SELECT, app_member); write only in own name (INSERT, app_member).

## booking_blocks

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `id` | uuid | no | PRIMARY KEY (id) |  |
| `branch_id` | uuid | no | FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE |  |
| `starts_at` | timestamp with time zone | no | CHECK ((starts_at < ends_at)) |  |
| `ends_at` | timestamp with time zone | no | CHECK ((starts_at < ends_at)) |  |

Who may do what: manager blocks a time (INSERT, app_member); manager frees a time (DELETE, app_member); staff read blocked times (SELECT, app_member).

## booking_rules

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `branch_id` | uuid | no | PRIMARY KEY (branch_id); FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE |  |
| `auto` | boolean | no |  | True: a reservation that fits at one table is confirmed at once. |
| `seats` | integer | no | CHECK ((max_guests <= seats)); CHECK (((seats >= 1) AND (seats <= 500))) | Most guests with a reservation at the same time. |
| `hold_minutes` | integer | no | CHECK ((hold_minutes = ANY (ARRAY[60, 90, 120, 150, 180, 240]))) |  |
| `max_guests` | integer | no | CHECK ((max_guests <= seats)); CHECK (((max_guests >= 1) AND (max_guests <= 50))) |  |
| `lead_minutes` | integer | no | CHECK ((lead_minutes = ANY (ARRAY[30, 60, 120, 240, 1440]))) |  |
| `soon_minutes` | integer | no | CHECK ((soon_minutes = ANY (ARRAY[0, 15, 30, 45, 60, 90, 120]))) | The floor plan shows a table as reserved this long before the guests come. |
| `grid_size` | integer | no | CHECK ((grid_size = ANY (ARRAY[5, 10, 20, 25]))) |  |

Who may do what: manager adds rules (INSERT, app_member); manager changes rules (UPDATE, app_member); staff read rules (SELECT, app_member).

## booking_tables

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `booking_id` | uuid | no | PRIMARY KEY (booking_id, table_id); FOREIGN KEY (booking_id, branch_id) REFERENCES bookings(id, branch_id) ON DELETE CASCADE |  |
| `branch_id` | uuid | no | FOREIGN KEY (booking_id, branch_id) REFERENCES bookings(id, branch_id) ON DELETE CASCADE; FOREIGN KEY (branch_id, table_id) REFERENCES shop_tables(branch_id, id) ON DELETE CASCADE |  |
| `table_id` | text | no | PRIMARY KEY (booking_id, table_id); FOREIGN KEY (branch_id, table_id) REFERENCES shop_tables(branch_id, id) ON DELETE CASCADE |  |
| `position` | integer | no |  |  |

Who may do what: hosts choose tables (INSERT, app_member); hosts free tables (DELETE, app_member); hosts read chosen tables (SELECT, app_member).

## bookings

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `id` | uuid | no | UNIQUE (id, branch_id); PRIMARY KEY (id) |  |
| `branch_id` | uuid | no | UNIQUE (id, branch_id); FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE |  |
| `at` | timestamp with time zone | no |  |  |
| `duration` | integer | no | CHECK (((duration >= 1) AND (duration <= 1440))) |  |
| `guests` | integer | no | CHECK (((guests >= 1) AND (guests <= 60))) |  |
| `name` | text | no | CHECK (((length(name) >= 1) AND (length(name) <= 80))) |  |
| `phone` | text | no | CHECK ((length(phone) <= 20)) |  |
| `phone_key` | text | no | CHECK ((phone_key ~ '^[0-9]*$'::text)) | Only the digits, always written in the same way, to find the same guest again. |
| `note` | text | no | CHECK ((length(note) <= 120)) |  |
| `area` | text | no | CHECK ((length(area) <= 80)) | The floor that the guest asked for. |
| `status` | text | no | CHECK ((status = ANY (ARRAY['pending'::text, 'confirmed'::text, 'seated'::text, 'done'::text, 'declined'::text, 'cancelled'::text, 'noshow'::text]))) |  |
| `source` | text | no | CHECK ((source = ANY (ARRAY['guest'::text, 'staff'::text]))) |  |
| `reason` | text | yes | CHECK ((reason = ANY (ARRAY['full'::text, 'closed'::text, 'other'::text]))) |  |
| `closed_by` | text | yes | CHECK ((closed_by = ANY (ARRAY['guest'::text, 'shop'::text]))) |  |
| `seated_at` | timestamp with time zone | yes |  |  |
| `completed_at` | timestamp with time zone | yes |  |  |
| `created_at` | timestamp with time zone | no |  |  |
| `answered_at` | timestamp with time zone | yes |  |  |
| `secret_hash` | text | yes | UNIQUE (secret_hash) | The private link of the guest. Only a hash, so nobody can read the link from here. |

Who may do what: hosts add reservations (INSERT, app_member); hosts change reservations (UPDATE, app_member); hosts read reservations (SELECT, app_member).

## branch_cuisines

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `branch_id` | uuid | no | PRIMARY KEY (branch_id, cuisine_id); FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE |  |
| `cuisine_id` | text | no | PRIMARY KEY (branch_id, cuisine_id); FOREIGN KEY (cuisine_id) REFERENCES cuisine_types(id) ON DELETE CASCADE |  |

Who may do what: everybody reads cuisines of active shops (SELECT, anon, authenticated); manager adds cuisines (INSERT, app_member); manager removes cuisines (DELETE, app_member); staff read cuisines (SELECT, app_member).

## branch_foods

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `branch_id` | uuid | no | PRIMARY KEY (branch_id, food_id); FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE |  |
| `food_id` | text | no | PRIMARY KEY (branch_id, food_id); FOREIGN KEY (food_id) REFERENCES food_types(id) ON DELETE CASCADE |  |

Who may do what: everybody reads food of active shops (SELECT, anon, authenticated); manager adds food (INSERT, app_member); manager removes food (DELETE, app_member); staff read food (SELECT, app_member).

## branch_services

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `branch_id` | uuid | no | PRIMARY KEY (branch_id, service); FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE |  |
| `service` | text | no | PRIMARY KEY (branch_id, service); CHECK ((service = ANY (ARRAY['menu'::text, 'reservations'::text, 'tables'::text, 'pickup'::text, 'delivery'::text]))) |  |
| `paused` | boolean | no |  |  |

Who may do what: admin adds services (INSERT, app_member); admin removes services (DELETE, app_member); everybody reads services of active shops (SELECT, anon, authenticated); members read services of their shops (SELECT, app_member).

## branch_types

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `branch_id` | uuid | no | PRIMARY KEY (branch_id, type_id); FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE |  |
| `type_id` | text | no | PRIMARY KEY (branch_id, type_id); FOREIGN KEY (type_id) REFERENCES business_types(id) |  |

Who may do what: everybody reads types of active shops (SELECT, anon, authenticated); manager adds types (INSERT, app_member); manager removes types (DELETE, app_member); members read types of their shops (SELECT, app_member).

## branches

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `id` | uuid | no | UNIQUE (id, business_id); PRIMARY KEY (id) |  |
| `business_id` | uuid | no | UNIQUE (id, business_id); FOREIGN KEY (business_id) REFERENCES businesses(id) |  |
| `city_id` | text | no | FOREIGN KEY (city_id) REFERENCES cities(id) |  |
| `slug` | text | no | UNIQUE (slug); CHECK ((slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'::text)) | Part of the web address. Printed in QR codes, so it must not change later. |
| `name` | text | no | CHECK ((length(TRIM(BOTH FROM name)) >= 2)) |  |
| `description_bs` | text | no |  |  |
| `description_en` | text | no |  |  |
| `address` | text | no |  |  |
| `phone` | text | no |  |  |
| `logo_text` | text | no |  |  |
| `color` | text | no | CHECK ((color ~ '^#[0-9a-f]{6}$'::text)) |  |
| `status` | text | no | CHECK ((status = ANY (ARRAY['pending'::text, 'active'::text, 'suspended'::text, 'rejected'::text]))) |  |
| `listed` | boolean | no |  | False: opens only by its link or QR code, and is not on the marketplace. |
| `created_at` | timestamp with time zone | no |  |  |
| `cover_color` | text | no | CHECK ((cover_color ~ '^#[0-9a-f]{6}$'::text)) |  |
| `art` | text[] | no | CHECK (((cardinality(art) >= 1) AND (cardinality(art) <= 3))) | Drawings on the cover while there is no cover photo. |
| `languages` | text[] | no | CHECK (((languages <@ ARRAY['de'::text, 'tr'::text]) AND (cardinality(languages) <= 2))) | More languages of the menu, beside Bosnian and English. |
| `halal` | boolean | no |  | All food in the shop is halal. The shop says so itself. |
| `prep_minutes` | integer | no | CHECK (((prep_minutes >= 5) AND (prep_minutes <= 120))) | Usual preparation time. Counts only for shops that take orders. |
| `paused` | text[] | no | CHECK ((paused <@ ARRAY['reservations'::text, 'tables'::text, 'pickup'::text, 'delivery'::text])) | Services that the shop stopped for now. They stay published. |

Who may do what: admin adds shops (INSERT, app_member); everybody reads active shops (SELECT, anon, authenticated); manager changes shop details (UPDATE, app_member); members read their shops (SELECT, app_member).

## business_types

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `id` | text | no | PRIMARY KEY (id) |  |
| `name_bs` | text | no |  |  |
| `name_en` | text | no |  |  |
| `position` | integer | no |  |  |
| `active` | boolean | no |  |  |
| `many_bs` | text | no |  | Name on the home page, such as "Pizzerije". |
| `many_en` | text | no |  |  |
| `art` | text | no | CHECK ((art ~ '^[a-z]+(:[a-z]+)?$'::text)) |  |
| `foods` | text[] | no |  | Food groups that such a shop usually has. "*" means all. |

Who may do what: admin adds business types (INSERT, app_member); admin changes business types (UPDATE, app_member); admin deletes business types (DELETE, app_member); everybody reads active types (SELECT, anon, authenticated); members read types (SELECT, app_member).

## businesses

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `id` | uuid | no | PRIMARY KEY (id) |  |
| `name` | text | no |  |  |
| `created_at` | timestamp with time zone | no |  |  |

Who may do what: admin adds businesses (INSERT, app_member); members read their business (SELECT, app_member).

## cities

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `id` | text | no | PRIMARY KEY (id) |  |
| `name` | text | no |  |  |
| `position` | integer | no |  |  |
| `active` | boolean | no |  |  |

Who may do what: admin adds towns (INSERT, app_member); admin changes towns (UPDATE, app_member); admin deletes towns (DELETE, app_member); everybody reads active towns and towns of active shops (SELECT, anon, authenticated); members read towns (SELECT, app_member).

## closed_days

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `branch_id` | uuid | no | PRIMARY KEY (branch_id, day); FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE |  |
| `day` | date | no | PRIMARY KEY (branch_id, day) |  |
| `label` | text | no |  |  |

Who may do what: everybody reads closed days of active shops (SELECT, anon, authenticated); manager adds closed days (INSERT, app_member); manager deletes closed days (DELETE, app_member); staff read closed days (SELECT, app_member).

## credentials

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `id` | uuid | no | PRIMARY KEY (id) |  |
| `account_id` | text | no | UNIQUE (provider_id, account_id) |  |
| `provider_id` | text | no | UNIQUE (provider_id, account_id) |  |
| `user_id` | uuid | no | FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE |  |
| `access_token` | text | yes |  |  |
| `refresh_token` | text | yes |  |  |
| `id_token` | text | yes |  |  |
| `access_token_expires_at` | timestamp with time zone | yes |  |  |
| `refresh_token_expires_at` | timestamp with time zone | yes |  |  |
| `scope` | text | yes |  |  |
| `password` | text | yes |  | Only a scrypt hash. Nobody can read the password from it. |
| `created_at` | timestamp with time zone | no |  |  |
| `updated_at` | timestamp with time zone | no |  |  |

Who may do what: closed for everybody except the server.

## cuisine_types

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `id` | text | no | PRIMARY KEY (id) |  |
| `name_bs` | text | no |  |  |
| `name_en` | text | no |  |  |
| `position` | integer | no |  |  |
| `active` | boolean | no |  |  |

Who may do what: admin adds cuisines (INSERT, app_member); admin changes cuisines (UPDATE, app_member); admin deletes cuisines (DELETE, app_member); everybody reads active cuisines (SELECT, anon, authenticated); members read cuisines (SELECT, app_member).

## dish_prices

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `id` | uuid | no | PRIMARY KEY (id) |  |
| `dish_id` | uuid | no | FOREIGN KEY (dish_id) REFERENCES dishes(id) ON DELETE CASCADE |  |
| `price` | integer | no |  |  |
| `since` | timestamp with time zone | no |  |  |
| `until` | timestamp with time zone | yes |  |  |

Who may do what: staff read prices (SELECT, app_member).

## dishes

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `id` | uuid | no | UNIQUE (id, branch_id); PRIMARY KEY (id) |  |
| `branch_id` | uuid | no | UNIQUE (id, branch_id); FOREIGN KEY (category_id, branch_id) REFERENCES menu_categories(id, branch_id); FOREIGN KEY (original_id, branch_id) REFERENCES dishes(id, branch_id) ON DELETE CASCADE |  |
| `category_id` | uuid | yes | FOREIGN KEY (category_id, branch_id) REFERENCES menu_categories(id, branch_id); CHECK (((weekdays IS NULL) = (category_id IS NOT NULL))) |  |
| `name_bs` | text | no | CHECK (((length(TRIM(BOTH FROM name_bs)) >= 2) AND (length(TRIM(BOTH FROM name_bs)) <= 80))) |  |
| `name_en` | text | no |  |  |
| `description_bs` | text | no |  |  |
| `description_en` | text | no |  |  |
| `price` | integer | no | CHECK (((old_price > price) AND (old_price < 100000))); CHECK (((price > 0) AND (price < 100000))) | In feninga: 12,50 KM = 1250 |
| `available` | boolean | no |  |  |
| `recommended` | boolean | no |  |  |
| `allergens` | text[] | no | CHECK ((allergens <@ ARRAY['gluten'::text, 'crustaceans'::text, 'eggs'::text, 'fish'::text, 'peanuts'::text, 'soy'::text, 'milk'::text, 'nuts'::text, 'celery'::text, 'mustard'::text, 'sesame'::text, 'sulphites'::text, 'lupin'::text, 'molluscs'::text])); CHECK ((NOT (('vegetarian'::text = ANY (labels)) AND (allergens && ARRAY['fish'::text, 'crustaceans'::text, 'molluscs'::text])))); CHECK ((NOT (('vegan'::text = ANY (labels)) AND (allergens && ARRAY['milk'::text, 'eggs'::text, 'fish'::text, 'crustaceans'::text, 'molluscs'::text])))); CHECK ((NOT (('gluten_free'::text = ANY (labels)) AND (allergens && ARRAY['gluten'::text])))) |  |
| `labels` | text[] | no | CHECK ((NOT (('vegetarian'::text = ANY (labels)) AND (allergens && ARRAY['fish'::text, 'crustaceans'::text, 'molluscs'::text])))); CHECK ((NOT (('vegan'::text = ANY (labels)) AND (allergens && ARRAY['milk'::text, 'eggs'::text, 'fish'::text, 'crustaceans'::text, 'molluscs'::text])))); CHECK ((NOT (('gluten_free'::text = ANY (labels)) AND (allergens && ARRAY['gluten'::text])))); CHECK ((labels <@ ARRAY['hot'::text, 'vegetarian'::text, 'vegan'::text, 'gluten_free'::text, 'new'::text, 'for_two'::text])) |  |
| `position` | integer | no |  |  |
| `created_at` | timestamp with time zone | no |  |  |
| `updated_at` | timestamp with time zone | no |  |  |
| `highlight_bs` | text | no | CHECK ((length(highlight_bs) <= 30)) |  |
| `highlight_en` | text | no | CHECK ((length(highlight_en) <= 30)) |  |
| `weekdays` | integer[] | yes | CHECK (((weekdays IS NULL) = (category_id IS NOT NULL))); CHECK (((old_price IS NULL) OR (weekdays IS NULL))); CHECK ((NOT (draft AND (weekdays IS NOT NULL)))); CHECK ((((cardinality(weekdays) >= 1) AND (cardinality(weekdays) <= 7)) AND (weekdays <@ ARRAY[0, 1, 2, 3, 4, 5, 6]))) | Daily offer: only on these days (0 = Sunday), and without a category. Empty: a dish of the menu. |
| `old_price` | integer | yes | CHECK (((old_price > price) AND (old_price < 100000))); CHECK (((old_price IS NULL) OR (weekdays IS NULL))) | Shown crossed out. Never higher than the lowest regular price of the last 30 days. |
| `draft` | boolean | no | CHECK (((original_id IS NULL) OR draft)); CHECK ((NOT (draft AND (weekdays IS NOT NULL)))) |  |
| `original_id` | uuid | yes | UNIQUE (original_id); FOREIGN KEY (original_id, branch_id) REFERENCES dishes(id, branch_id) ON DELETE CASCADE; CHECK (((original_id IS NULL) OR draft)) | In a draft: the dish that guests see now. Empty: new in the draft. |
| `art` | text | no | CHECK ((art ~ '^[a-z]+(:[a-z]+)?$'::text)) | Drawing that is shown while there is no photo. |
| `food_id` | text | yes | FOREIGN KEY (food_id) REFERENCES food_types(id); CHECK ((NOT (food_auto AND (food_id IS NOT NULL)))) |  |
| `food_auto` | boolean | no | CHECK ((NOT (food_auto AND (food_id IS NOT NULL)))) | True: the drawing decides the food group. False: food_id, or no group when it is empty. |
| `translations` | jsonb | no | CHECK (((jsonb_typeof(translations) = 'object'::text) AND (length((translations)::text) <= 4000))) | For example {"de": {"name": "Suppe", "desc": "Mit Brot"}}. A missing text is shown in English. |

Who may do what: everybody reads dishes of active shops (SELECT, anon, authenticated); manager adds dishes (INSERT, app_member); manager changes dishes (UPDATE, app_member); manager deletes dishes (DELETE, app_member); staff read dishes (SELECT, app_member).

## floor_plans

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `branch_id` | uuid | no | PRIMARY KEY (branch_id); FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE |  |
| `floors` | jsonb | no | CHECK (((jsonb_typeof(floors) = 'array'::text) AND (length((floors)::text) <= 500000))) | Floors with their sections and objects such as walls. The tables are in shop_tables. |
| `revision` | integer | no |  | Goes up with every saving, so two people cannot overwrite each other. |

Who may do what: manager adds the plan (INSERT, app_member); manager changes the plan (UPDATE, app_member); staff read the plan (SELECT, app_member).

## food_types

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `id` | text | no | PRIMARY KEY (id) |  |
| `name_bs` | text | no |  |  |
| `name_en` | text | no |  |  |
| `hint_bs` | text | no |  |  |
| `hint_en` | text | no |  |  |
| `art` | text | no | CHECK ((art ~ '^[a-z]+(:[a-z]+)?$'::text)) |  |
| `arts` | text[] | no |  | Drawings of the dishes that belong here. "pizza*" means all kinds of pizza. |
| `active` | boolean | no |  |  |
| `position` | integer | no |  |  |

Who may do what: admin adds food types (INSERT, app_member); admin changes food types (UPDATE, app_member); admin deletes food types (DELETE, app_member); everybody reads active food types (SELECT, anon, authenticated); members read food types (SELECT, app_member).

## memberships

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `id` | uuid | no | PRIMARY KEY (id) |  |
| `user_id` | uuid | no | UNIQUE (user_id, branch_id); FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE |  |
| `business_id` | uuid | no | FOREIGN KEY (branch_id, business_id) REFERENCES branches(id, business_id); FOREIGN KEY (business_id) REFERENCES businesses(id) |  |
| `branch_id` | uuid | yes | UNIQUE (user_id, branch_id); FOREIGN KEY (branch_id, business_id) REFERENCES branches(id, business_id); CHECK (((role = 'owner'::text) = (branch_id IS NULL))) |  |
| `role` | text | no | CHECK (((role = 'owner'::text) = (branch_id IS NULL))); CHECK ((role = ANY (ARRAY['owner'::text, 'manager'::text, 'waiter'::text, 'kitchen'::text, 'driver'::text]))) |  |
| `created_at` | timestamp with time zone | no |  |  |

Who may do what: admin makes owners (INSERT, app_member); owner gives staff roles (INSERT, app_member); owner takes staff roles (DELETE, app_member); read own and staff roles (SELECT, app_member).

## menu_categories

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `id` | uuid | no | UNIQUE (id, branch_id); PRIMARY KEY (id) |  |
| `branch_id` | uuid | no | UNIQUE (id, branch_id); FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE; FOREIGN KEY (original_id, branch_id) REFERENCES menu_categories(id, branch_id) ON DELETE CASCADE |  |
| `name_bs` | text | no | CHECK (((length(TRIM(BOTH FROM name_bs)) >= 2) AND (length(TRIM(BOTH FROM name_bs)) <= 60))) |  |
| `name_en` | text | no |  |  |
| `position` | integer | no |  |  |
| `draft` | boolean | no | CHECK (((original_id IS NULL) OR draft)) |  |
| `original_id` | uuid | yes | UNIQUE (original_id); FOREIGN KEY (original_id, branch_id) REFERENCES menu_categories(id, branch_id) ON DELETE CASCADE; CHECK (((original_id IS NULL) OR draft)) |  |
| `translations` | jsonb | no | CHECK (((jsonb_typeof(translations) = 'object'::text) AND (length((translations)::text) <= 2000))) | For example {"de": {"name": "Suppen"}}. A missing text is shown in English. |

Who may do what: everybody reads menus of active shops (SELECT, anon, authenticated); manager adds categories (INSERT, app_member); manager changes categories (UPDATE, app_member); manager deletes categories (DELETE, app_member); staff read the menu (SELECT, app_member).

## menu_drafts

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `branch_id` | uuid | no | PRIMARY KEY (branch_id); FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE |  |
| `started_at` | timestamp with time zone | no |  |  |

Who may do what: manager ends a draft (DELETE, app_member); manager starts a draft (INSERT, app_member); staff see that there is a draft (SELECT, app_member).

## menu_versions

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `branch_id` | uuid | no | PRIMARY KEY (branch_id); FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE |  |
| `saved_at` | timestamp with time zone | no |  |  |
| `menu` | jsonb | no |  |  |

Who may do what: manager reads the previous menu (SELECT, app_member); manager replaces the previous menu (UPDATE, app_member); manager saves the previous menu (INSERT, app_member).

## opening_hours

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `branch_id` | uuid | no | PRIMARY KEY (branch_id, weekday); FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE |  |
| `weekday` | integer | no | PRIMARY KEY (branch_id, weekday); CHECK (((weekday >= 0) AND (weekday <= 6))) | 0 = Sunday. A day without a row is closed. |
| `opens` | time without time zone | no | CHECK ((closes <> opens)) |  |
| `closes` | time without time zone | no | CHECK ((closes <> opens)) | Earlier than "opens" means the next day, for example 18:00 to 02:00. |

Who may do what: everybody reads hours of active shops (SELECT, anon, authenticated); manager adds hours (INSERT, app_member); manager deletes hours (DELETE, app_member); staff read hours (SELECT, app_member).

## phone_blocks

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `id` | uuid | no | PRIMARY KEY (id) |  |
| `branch_id` | uuid | yes | UNIQUE NULLS NOT DISTINCT (branch_id, phone_key); FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE | Empty: blocked by Klopa in all shops. |
| `phone_key` | text | no | UNIQUE NULLS NOT DISTINCT (branch_id, phone_key); CHECK ((phone_key ~ '^[0-9]{6,15}$'::text)) |  |
| `name` | text | no | CHECK ((length(name) <= 80)) |  |
| `note` | text | no | CHECK ((length(note) <= 160)) |  |
| `reported_at` | timestamp with time zone | yes |  | The shop asked Klopa to look at this number. Klopa decides about all shops. |
| `user_id` | uuid | no | FOREIGN KEY (user_id) REFERENCES users(id) |  |
| `at` | timestamp with time zone | no |  |  |

Who may do what: manager blocks a number (INSERT, app_member); manager reads blocked numbers (SELECT, app_member); manager reports a number (UPDATE, app_member); manager unblocks a number (DELETE, app_member).

## photos

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `id` | uuid | no | PRIMARY KEY (id) | Part of the web address. A new photo gets a new id, so browsers may keep the old one forever. |
| `branch_id` | uuid | no | FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE; FOREIGN KEY (dish_id, branch_id) REFERENCES dishes(id, branch_id) ON DELETE CASCADE |  |
| `dish_id` | uuid | yes | FOREIGN KEY (dish_id, branch_id) REFERENCES dishes(id, branch_id) ON DELETE CASCADE | Empty: the cover photo of the shop. |
| `small` | bytea | no | CHECK ((octet_length(small) <= 130000)) |  |
| `large` | bytea | no | CHECK ((octet_length(large) <= 400000)) |  |
| `created_at` | timestamp with time zone | no |  |  |

Who may do what: everybody reads photos of active shops (SELECT, anon, authenticated); manager adds photos (INSERT, app_member); manager deletes photos (DELETE, app_member); staff read photos (SELECT, app_member).

## platform_admins

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `user_id` | uuid | no | PRIMARY KEY (user_id); FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE |  |

Who may do what: own admin right (SELECT, app_member).

## platform_settings

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `id` | boolean | no | PRIMARY KEY (id); CHECK (id) |  |
| `radius_km` | integer | no | CHECK (((radius_km >= 1) AND (radius_km <= 50))) |  |
| `late_minutes` | integer | no | CHECK (((late_minutes >= 5) AND (late_minutes <= 120))) |  |
| `no_show_limit` | integer | no | CHECK (((no_show_limit >= 1) AND (no_show_limit <= 20))) |  |
| `approve_new` | boolean | no |  | False: a shop that Admin makes is active at once. |
| `english` | boolean | no |  |  |
| `filters_off` | text[] | no | CHECK ((filters_off <@ ARRAY['open'::text, 'price'::text, 'promo'::text, 'prep'::text, 'cuisine'::text, 'halal'::text, 'vegetarian'::text, 'vegan'::text, 'gluten_free'::text])) | Filters of the home page that guests do not see. |

Who may do what: admin changes the rules (UPDATE, app_member); everybody reads the public switches (SELECT, anon, authenticated); members read the rules (SELECT, app_member).

## rate_limits

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `key` | text | no | PRIMARY KEY (key) |  |
| `count` | integer | no |  |  |
| `until` | timestamp with time zone | no |  |  |

Who may do what: closed for everybody except the server.

## service_history

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `id` | uuid | no | PRIMARY KEY (id) |  |
| `branch_id` | uuid | no | FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE |  |
| `at` | timestamp with time zone | no |  |  |
| `services_before` | text[] | no |  |  |
| `listed_before` | boolean | no |  |  |
| `services` | text[] | no |  |  |
| `listed` | boolean | no |  |  |

Who may do what: admin writes the history (INSERT, app_member); staff see the history (SELECT, app_member).

## service_requests

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `branch_id` | uuid | no | PRIMARY KEY (branch_id); FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE |  |
| `services` | text[] | no | CHECK (((cardinality(services) >= 1) AND (services <@ ARRAY['menu'::text, 'reservations'::text, 'tables'::text, 'pickup'::text, 'delivery'::text]))) |  |
| `listed` | boolean | no |  |  |
| `user_id` | uuid | no | FOREIGN KEY (user_id) REFERENCES users(id) |  |
| `at` | timestamp with time zone | no |  |  |

Who may do what: admin closes the request (DELETE, app_member); manager asks for services (INSERT, app_member); manager changes the request (UPDATE, app_member); staff see the request (SELECT, app_member).

## sessions

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `id` | uuid | no | PRIMARY KEY (id) |  |
| `token` | text | no | UNIQUE (token) |  |
| `user_id` | uuid | no | FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE |  |
| `expires_at` | timestamp with time zone | no |  |  |
| `ip_address` | text | yes |  |  |
| `user_agent` | text | yes |  |  |
| `created_at` | timestamp with time zone | no |  |  |
| `updated_at` | timestamp with time zone | no |  |  |

Who may do what: closed for everybody except the server.

## shop_crm

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `branch_id` | uuid | no | PRIMARY KEY (branch_id); FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE |  |
| `person` | text | no | CHECK ((length(person) <= 60)) |  |
| `email` | text | no | CHECK ((length(email) <= 120)) |  |
| `company` | text | no | CHECK ((length(company) <= 80)) |  |
| `address` | text | no | CHECK ((length(address) <= 100)) |  |
| `jib` | text | no | CHECK ((jib ~ '^([0-9]{13})?$'::text)) |  |
| `vat_no` | text | no | CHECK ((vat_no ~ '^([0-9]{12})?$'::text)) |  |
| `remind_on` | date | yes |  |  |
| `remind_text` | text | no | CHECK ((length(remind_text) <= 160)) |  |

Who may do what: only admin adds contacts (INSERT, app_member); only admin changes contacts (UPDATE, app_member); only admin reads contacts (SELECT, app_member).

## shop_notes

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `id` | uuid | no | PRIMARY KEY (id) |  |
| `branch_id` | uuid | no | FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE |  |
| `kind` | text | no | CHECK ((kind = ANY (ARRAY['call'::text, 'email'::text, 'visit'::text, 'note'::text]))) |  |
| `text` | text | no | CHECK (((length(text) >= 1) AND (length(text) <= 400))) |  |
| `user_id` | uuid | no | FOREIGN KEY (user_id) REFERENCES users(id) |  |
| `at` | timestamp with time zone | no |  |  |

Who may do what: only admin adds notes (INSERT, app_member); only admin deletes notes (DELETE, app_member); only admin reads notes (SELECT, app_member).

## shop_tables

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `branch_id` | uuid | no | PRIMARY KEY (branch_id, id); FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE |  |
| `id` | text | no | PRIMARY KEY (branch_id, id); CHECK ((id ~ '^[A-Za-z0-9_-]{1,80}$'::text)) |  |
| `floor_id` | text | no |  |  |
| `area` | text | no | CHECK (((length(area) >= 1) AND (length(area) <= 80))) | Name of the floor. Guests can ask for it. |
| `name` | text | no | CHECK (((length(name) >= 1) AND (length(name) <= 8))) |  |
| `seats` | integer | no | CHECK (((seats >= 1) AND (seats <= 30))) |  |
| `reservable` | boolean | no |  |  |
| `shape` | text | no | CHECK ((shape = ANY (ARRAY['square'::text, 'rect'::text, 'round'::text]))) |  |
| `x` | double precision | no |  |  |
| `y` | double precision | no |  |  |
| `w` | double precision | no | CHECK ((w > (0)::double precision)) |  |
| `h` | double precision | no | CHECK ((h > (0)::double precision)) |  |
| `rot` | double precision | no |  |  |
| `position` | integer | no |  |  |
| `code` | text | no | UNIQUE (code) | For the QR code of the table (phase 4). |
| `removed` | boolean | no |  | Taken from the plan. The row stays, because old reservations point to it. |

Who may do what: manager adds tables (INSERT, app_member); manager changes tables (UPDATE, app_member); staff read tables (SELECT, app_member).

## two_factors

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `id` | uuid | no | PRIMARY KEY (id) |  |
| `user_id` | uuid | no | FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE |  |
| `secret` | text | no |  |  |
| `backup_codes` | text | no |  |  |
| `verified` | boolean | yes |  |  |
| `failed_verification_count` | integer | yes |  |  |
| `locked_until` | timestamp with time zone | yes |  |  |

Who may do what: closed for everybody except the server.

## users

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `id` | uuid | no | PRIMARY KEY (id) |  |
| `name` | text | no |  |  |
| `email` | text | no | UNIQUE (email) | Shop accounts have no email: username@accounts.invalid |
| `email_verified` | boolean | no |  |  |
| `image` | text | yes |  |  |
| `username` | text | yes | UNIQUE (username) |  |
| `display_username` | text | yes |  |  |
| `two_factor_enabled` | boolean | yes |  |  |
| `disabled` | boolean | no |  | Turned off by the owner. The person is signed out and cannot sign in. |
| `created_at` | timestamp with time zone | no |  |  |
| `updated_at` | timestamp with time zone | no |  |  |

Who may do what: admin helps shop accounts (UPDATE, app_member); owner changes staff accounts (UPDATE, app_member); read own and managed accounts (SELECT, app_member).

## verifications

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `id` | uuid | no | PRIMARY KEY (id) |  |
| `identifier` | text | no |  |  |
| `value` | text | no |  |  |
| `expires_at` | timestamp with time zone | no |  |  |
| `created_at` | timestamp with time zone | no |  |  |
| `updated_at` | timestamp with time zone | no |  |  |

Who may do what: closed for everybody except the server.
