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
