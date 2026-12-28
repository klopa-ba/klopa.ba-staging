# Tables and columns

Written by `npm run db:generate` from the migrations. Do not change by hand.

## ad_attempts

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `id` | uuid | no | PRIMARY KEY (id) |  |
| `branch_id` | uuid | no | FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE |  |
| `kind` | text | no | CHECK ((kind = ANY (ARRAY['contact'::text, 'promo'::text, 'word'::text, 'price'::text]))) |  |
| `place` | text | no | CHECK ((place = ANY (ARRAY['name'::text, 'desc'::text, 'notice'::text, 'dish'::text, 'message'::text, 'reply'::text, 'banner'::text]))) |  |
| `text` | text | no | CHECK ((length(text) <= 120)) |  |
| `times` | integer | no | CHECK ((times > 0)) |  |
| `status` | text | no | CHECK ((status = ANY (ARRAY['open'::text, 'ignored'::text, 'warned'::text, 'stopped'::text]))) |  |
| `at` | timestamp with time zone | no |  |  |
| `answered_at` | timestamp with time zone | yes |  |  |

Who may do what: admin answers attempts (UPDATE, app_member); admin reads attempts, the manager only answers (SELECT, app_member).

## ad_banners

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `id` | uuid | no | PRIMARY KEY (id) | Part of the web address of the photo. A changed banner is a new row, so browsers may keep the old photo. |
| `branch_id` | uuid | yes | FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE | Empty: a notice of Klopa itself, shown after the paid ones. Then city_id says where, and empty means everywhere. |
| `city_id` | text | yes | FOREIGN KEY (city_id) REFERENCES cities(id) ON DELETE CASCADE |  |
| `active` | boolean | no |  |  |
| `title_bs` | text | no | CHECK (((length(TRIM(BOTH FROM title_bs)) >= 2) AND (length(TRIM(BOTH FROM title_bs)) <= 40))) |  |
| `title_en` | text | no | CHECK ((length(title_en) <= 40)) |  |
| `text_bs` | text | no | CHECK ((length(text_bs) <= 70)) |  |
| `text_en` | text | no | CHECK ((length(text_en) <= 70)) |  |
| `art` | text | no | CHECK ((art ~ '^[a-z]{2,20}(:[a-z]{2,20})?$'::text)) |  |
| `color` | text | no | CHECK ((color ~ '^#[0-9a-f]{6}$'::text)) |  |
| `photo` | bytea | yes | CHECK ((octet_length(photo) <= 60000)) |  |
| `created_at` | timestamp with time zone | no |  |  |

Who may do what: admin adds banners (INSERT, app_member); admin changes banners (UPDATE, app_member); admin deletes banners (DELETE, app_member); everybody reads shown banners (SELECT, anon, authenticated); manager and admin read banners (SELECT, app_member).

## ad_blocks

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `branch_id` | uuid | no | PRIMARY KEY (branch_id); FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE |  |
| `at` | timestamp with time zone | no |  |  |

Who may do what: admin allows marketing (DELETE, app_member); admin stops marketing (INSERT, app_member); manager reads a stop (SELECT, app_member).

## ad_campaigns

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `id` | uuid | no | PRIMARY KEY (id) |  |
| `branch_id` | uuid | no | FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE |  |
| `kind` | text | no | FOREIGN KEY (kind) REFERENCES ad_places(kind); CHECK (((kind = 'banner'::text) = (banner_id IS NOT NULL))) |  |
| `pos` | integer | no | CHECK (((pos >= 1) AND (pos <= 100))) | The position in the row of the town of the shop. In one town, one position belongs to one shop at a time. |
| `days` | integer | no | CHECK (((days >= 1) AND (days <= 365))) |  |
| `price` | integer | no | CHECK (((price >= 0) AND (price <= 999999))) |  |
| `want_at` | timestamp with time zone | no |  |  |
| `status` | text | no | CHECK (((status = 'pending'::text) = (answered_at IS NULL))); CHECK (((status = 'approved'::text) = ((from_at IS NOT NULL) AND (to_at IS NOT NULL)))); CHECK ((status = ANY (ARRAY['pending'::text, 'approved'::text, 'rejected'::text]))) |  |
| `asked_at` | timestamp with time zone | no |  |  |
| `answered_at` | timestamp with time zone | yes | CHECK (((status = 'pending'::text) = (answered_at IS NULL))) | The month of the approval is the month of the invoice. |
| `from_at` | timestamp with time zone | yes | CHECK (((status = 'approved'::text) = ((from_at IS NOT NULL) AND (to_at IS NOT NULL)))); CHECK ((to_at >= from_at)) |  |
| `to_at` | timestamp with time zone | yes | CHECK (((status = 'approved'::text) = ((from_at IS NOT NULL) AND (to_at IS NOT NULL)))); CHECK ((to_at >= from_at)) |  |
| `paused_at` | timestamp with time zone | yes | CHECK (((paused_at IS NULL) OR (stopped_at IS NULL))) | The end moves by the length of the pause when the campaign goes on. |
| `stopped_at` | timestamp with time zone | yes | CHECK (((paused_at IS NULL) OR (stopped_at IS NULL))) |  |
| `by_klopa` | boolean | no |  |  |
| `note` | text | no | CHECK ((length(note) <= 80)) | Only for Klopa. |
| `reason` | text | no | CHECK ((length(reason) <= 160)) |  |
| `banner_id` | uuid | yes | FOREIGN KEY (banner_id) REFERENCES ad_banners(id); CHECK (((kind = 'banner'::text) = (banner_id IS NOT NULL))) |  |
| `asked_by` | uuid | yes | FOREIGN KEY (asked_by) REFERENCES users(id) | Null: made by Klopa, or from before it was saved and not certain. |
| `answered_by` | uuid | yes | FOREIGN KEY (answered_by) REFERENCES users(id) | Null: it waits, it was approved automatically, or it is from before it was saved. |
| `automatic` | boolean | no |  |  |
| `asked` | jsonb | yes |  | pos, days and price as the shop asked. Null: made by Klopa, or not known. |
| `approved` | jsonb | yes |  | pos, days and price at the moment of the approval. Later changes are only in the activity. |

Who may do what: admin adds campaigns (INSERT, app_member); admin changes campaigns (UPDATE, app_member); owner and admin read campaigns (SELECT, app_member).

## ad_counts

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `branch_id` | uuid | no | PRIMARY KEY (branch_id, day, kind); FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE |  |
| `day` | date | no | PRIMARY KEY (branch_id, day, kind) |  |
| `kind` | text | no | PRIMARY KEY (branch_id, day, kind); FOREIGN KEY (kind) REFERENCES ad_places(kind) |  |
| `views` | integer | no | CHECK ((views >= 0)) |  |
| `clicks` | integer | no | CHECK ((clicks >= 0)) |  |

Who may do what: manager reads how often places were seen (SELECT, app_member).

## ad_places

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `kind` | text | no | PRIMARY KEY (kind); CHECK ((kind = ANY (ARRAY['banner'::text, 'brand'::text, 'featured'::text, 'delivery'::text, 'deals'::text]))) |  |
| `selling` | boolean | no |  |  |
| `slots` | integer | no | CHECK (((slots >= 1) AND (slots <= 100))) |  |
| `prices` | integer[] | no | CHECK (((cardinality(prices) = 3) AND (0 <= ALL (prices)) AND (1000000 > ALL (prices)))) |  |

Who may do what: admin changes the prices of places (UPDATE, app_member); admin reads the prices of places (SELECT, app_member).

## ad_settings

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `id` | boolean | no | PRIMARY KEY (id); CHECK (id) |  |
| `days` | integer[] | no | CHECK (((cardinality(days) = 3) AND ((days[1] >= 1) AND (days[1] <= 365)) AND (days[2] > days[1]) AND (days[3] > days[2]) AND (days[3] <= 365))) | The three lengths that shops can choose. |
| `auto` | boolean | no |  | Requests are approved at once. Banners always wait for Admin. |
| `guest_town` | text | yes | FOREIGN KEY (guest_town) REFERENCES cities(id) ON DELETE SET NULL | Visitors without a town see the banners and rows of this town. Empty: the first position of every town. |
| `rows` | text[] | no | CHECK (((cardinality(rows) = 4) AND (rows @> '{brand,featured,delivery,deals}'::text[]))) | The order of the rows on the home page. A town can have its own in ad_towns. |
| `alerts_on` | boolean | no |  |  |
| `alert_days` | integer | no | CHECK (((alert_days >= 1) AND (alert_days <= 60))) |  |
| `alert_cut` | integer | no | CHECK (((alert_cut >= 1) AND (alert_cut <= 90))) |  |
| `words` | text[] | no | CHECK ((cardinality(words) <= 50)) | Words that Admin forbids in texts of shops. |

Who may do what: admin changes the settings of marketing (UPDATE, app_member); admin reads the settings of marketing (SELECT, app_member); everybody reads the order of the rows (SELECT, anon, authenticated).

## ad_towns

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `city_id` | text | no | PRIMARY KEY (city_id); FOREIGN KEY (city_id) REFERENCES cities(id) ON DELETE CASCADE |  |
| `banner_prices` | integer[] | yes | CHECK (((cardinality(banner_prices) = 3) AND (0 <= ALL (banner_prices)) AND (1000000 > ALL (banner_prices)))) |  |
| `rows` | text[] | yes | CHECK (((cardinality(rows) = 4) AND (rows @> '{brand,featured,delivery,deals}'::text[]))) |  |

Who may do what: admin adds what a town has (INSERT, app_member); admin changes what a town has (UPDATE, app_member); admin reads what a town has (SELECT, app_member); everybody reads the order of a town (SELECT, anon, authenticated).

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
| `status` | text | no | CHECK (((cleared_at IS NULL) OR ((status <> 'new'::text) AND (concat(name, owner, company, phone, address, description, reason) = ''::text)))); CHECK (((status <> 'rejected'::text) OR (decided_by IS NULL) OR (cleared_at IS NOT NULL) OR (length(TRIM(BOTH FROM reason)) >= 3))); CHECK ((status = ANY (ARRAY['new'::text, 'accepted'::text, 'rejected'::text]))) |  |
| `name` | text | no | CHECK (((cleared_at IS NULL) OR ((status <> 'new'::text) AND (concat(name, owner, company, phone, address, description, reason) = ''::text)))); CHECK (((cleared_at IS NOT NULL) OR ((length(TRIM(BOTH FROM name)) >= 2) AND (length(TRIM(BOTH FROM name)) <= 60)))) |  |
| `owner` | text | no | CHECK (((cleared_at IS NULL) OR ((status <> 'new'::text) AND (concat(name, owner, company, phone, address, description, reason) = ''::text)))); CHECK (((cleared_at IS NOT NULL) OR ((length(TRIM(BOTH FROM owner)) >= 2) AND (length(TRIM(BOTH FROM owner)) <= 60)))) |  |
| `company` | text | no | CHECK (((cleared_at IS NULL) OR ((status <> 'new'::text) AND (concat(name, owner, company, phone, address, description, reason) = ''::text)))); CHECK ((length(company) <= 80)) |  |
| `phone` | text | no | CHECK (((cleared_at IS NULL) OR ((status <> 'new'::text) AND (concat(name, owner, company, phone, address, description, reason) = ''::text)))); CHECK ((length(phone) <= 20)) |  |
| `address` | text | no | CHECK ((length(address) <= 100)); CHECK (((cleared_at IS NULL) OR ((status <> 'new'::text) AND (concat(name, owner, company, phone, address, description, reason) = ''::text)))) |  |
| `city_id` | text | no | FOREIGN KEY (city_id) REFERENCES cities(id) |  |
| `description` | text | no | CHECK (((cleared_at IS NULL) OR ((status <> 'new'::text) AND (concat(name, owner, company, phone, address, description, reason) = ''::text)))); CHECK ((length(description) <= 300)) |  |
| `types` | text[] | no | CHECK (((cardinality(types) >= 1) AND (cardinality(types) <= 5))) |  |
| `services` | text[] | no | CHECK (((cardinality(services) >= 1) AND (services <@ ARRAY['menu'::text, 'reservations'::text, 'tables'::text, 'pickup'::text, 'delivery'::text]))) |  |
| `listed` | boolean | no |  |  |
| `branch_id` | uuid | yes | FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE SET NULL | The shop that Admin made from it. |
| `created_at` | timestamp with time zone | no |  |  |
| `decided_at` | timestamp with time zone | yes |  |  |
| `decided_by` | uuid | yes | FOREIGN KEY (decided_by) REFERENCES users(id); CHECK (((status <> 'rejected'::text) OR (decided_by IS NULL) OR (cleared_at IS NOT NULL) OR (length(TRIM(BOTH FROM reason)) >= 3))) | Null: it waits, or it is from before this was saved and not certain. |
| `reason` | text | no | CHECK (((cleared_at IS NULL) OR ((status <> 'new'::text) AND (concat(name, owner, company, phone, address, description, reason) = ''::text)))); CHECK (((status <> 'rejected'::text) OR (decided_by IS NULL) OR (cleared_at IS NOT NULL) OR (length(TRIM(BOTH FROM reason)) >= 3))); CHECK ((length(reason) <= 300)) | Only for Klopa. The applicant hears the answer by phone. |
| `cleared_at` | timestamp with time zone | yes | CHECK (((cleared_at IS NULL) OR ((status <> 'new'::text) AND (concat(name, owner, company, phone, address, description, reason) = ''::text)))); CHECK (((cleared_at IS NOT NULL) OR ((length(TRIM(BOTH FROM name)) >= 2) AND (length(TRIM(BOTH FROM name)) <= 60)))); CHECK (((cleared_at IS NOT NULL) OR ((length(TRIM(BOTH FROM owner)) >= 2) AND (length(TRIM(BOTH FROM owner)) <= 60)))); CHECK (((status <> 'rejected'::text) OR (decided_by IS NULL) OR (cleared_at IS NOT NULL) OR (length(TRIM(BOTH FROM reason)) >= 3))) | When Admin deleted the personal data. Date, town and decision stay. |

Who may do what: admin decides on applications (UPDATE, app_member); admin reads applications (SELECT, app_member).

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

## billing_settings

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `id` | boolean | no | PRIMARY KEY (id); CHECK (id) |  |
| `name` | text | no | CHECK (((length(TRIM(BOTH FROM name)) >= 2) AND (length(TRIM(BOTH FROM name)) <= 80))) |  |
| `address` | text | no | CHECK ((length(address) <= 100)) |  |
| `jib` | text | no | CHECK ((jib ~ '^([0-9]{13})?$'::text)) |  |
| `vat_no` | text | no | CHECK ((vat_no ~ '^([0-9]{12})?$'::text)) |  |
| `account` | text | no | CHECK ((length(account) <= 40)) |  |
| `bank` | text | no | CHECK ((length(bank) <= 60)) |  |
| `email` | text | no | CHECK ((length(email) <= 120)) |  |
| `due_days` | integer | no | CHECK (((due_days >= 1) AND (due_days <= 90))) |  |
| `vat_on` | boolean | no |  |  |
| `vat_rate` | integer | no | CHECK (((vat_rate >= 0) AND (vat_rate <= 100))) |  |
| `free_months` | integer | no | CHECK (((free_months >= 0) AND (free_months <= 24))) |  |

Who may do what: admin changes Klopa's company (UPDATE, app_member); everybody reads the free months (SELECT, anon, authenticated); owners and admin read Klopa's company (SELECT, app_member).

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
| `email` | text | no | CHECK ((length(email) <= 120)) | Only if the guest wants the answer by email. The shop cannot read it, and it is deleted 30 days after the visit. |
| `lang` | text | no | CHECK ((lang = ANY (ARRAY['bs'::text, 'en'::text]))) | The language of the guest, for the email. |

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
| `accepting` | boolean | no |  | False: no new orders at all, for example because the kitchen closed early. Reservations go on. |
| `instagram` | text | no | CHECK ((instagram ~ '^[A-Za-z0-9._-]{0,60}$'::text)) | Name of the page, without @ and without the address. Empty: not shown. |
| `facebook` | text | no | CHECK ((facebook ~ '^[A-Za-z0-9._-]{0,60}$'::text)) | Name of the page, without the address. Empty: not shown. |

Who may do what: admin adds shops (INSERT, app_member); everybody reads active shops (SELECT, anon, authenticated); manager changes shop details (UPDATE, app_member); members read their shops (SELECT, app_member).

## business_billing

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `business_id` | uuid | no | PRIMARY KEY (business_id); FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE |  |
| `together` | boolean | no | CHECK (((NOT together) OR ((length(TRIM(BOTH FROM company)) >= 2) AND (jib <> ''::text)))) | The next invoices are made for the whole company. Changes nothing on invoices that exist. |
| `company` | text | no | CHECK (((NOT together) OR ((length(TRIM(BOTH FROM company)) >= 2) AND (jib <> ''::text)))); CHECK ((length(company) <= 80)) |  |
| `address` | text | no | CHECK ((length(address) <= 100)) |  |
| `jib` | text | no | CHECK (((NOT together) OR ((length(TRIM(BOTH FROM company)) >= 2) AND (jib <> ''::text)))); CHECK ((jib ~ '^([0-9]{13})?$'::text)) |  |
| `vat_no` | text | no | CHECK ((vat_no ~ '^([0-9]{12})?$'::text)) |  |
| `email` | text | no | CHECK ((length(email) <= 120)) |  |

Who may do what: only admin adds billing of companies (INSERT, app_member); only admin changes billing of companies (UPDATE, app_member); only admin reads billing of companies (SELECT, app_member).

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

Who may do what: admin adds businesses (INSERT, app_member); admin renames businesses (UPDATE, app_member); members read their business (SELECT, app_member).

## cash_days

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `branch_id` | uuid | no | PRIMARY KEY (branch_id, day); FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE |  |
| `day` | date | no | PRIMARY KEY (branch_id, day) |  |
| `counted` | integer | no | CHECK (((counted >= 0) AND (counted <= 99999999))) |  |
| `note` | text | no | CHECK ((length(note) <= 200)) |  |
| `closed_at` | timestamp with time zone | no |  |  |
| `user_id` | uuid | yes | FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL |  |
| `who` | text | no |  |  |

Who may do what: manager closes a day (INSERT, app_member); manager opens a day (DELETE, app_member); staff see closed days (SELECT, app_member).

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

## complaint_steps

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `id` | uuid | no | PRIMARY KEY (id) |  |
| `complaint_id` | uuid | no | FOREIGN KEY (complaint_id) REFERENCES complaints(id) ON DELETE CASCADE |  |
| `user_id` | uuid | no | FOREIGN KEY (user_id) REFERENCES users(id) |  |
| `at` | timestamp with time zone | no |  |  |
| `step` | text | no | CHECK (((step = 'take'::text) OR (length(TRIM(BOTH FROM text)) >= 3))); CHECK ((step = ANY (ARRAY['take'::text, 'answer'::text, 'note'::text, 'done'::text, 'reopen'::text]))) |  |
| `text` | text | no | CHECK (((step = 'take'::text) OR (length(TRIM(BOTH FROM text)) >= 3))); CHECK ((length(text) <= 400)) |  |

Who may do what: manager adds steps, admin does not (INSERT, app_member); who sees the complaint sees its steps (SELECT, app_member).

## complaints

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `id` | uuid | no | PRIMARY KEY (id) |  |
| `order_id` | uuid | no | UNIQUE (order_id); FOREIGN KEY (order_id, branch_id) REFERENCES orders(id, branch_id) ON DELETE CASCADE |  |
| `branch_id` | uuid | no | FOREIGN KEY (order_id, branch_id) REFERENCES orders(id, branch_id) ON DELETE CASCADE |  |
| `customer_id` | uuid | yes | FOREIGN KEY (customer_id) REFERENCES users(id) ON DELETE SET NULL |  |
| `subject` | text | no | CHECK ((subject = ANY (ARRAY['missing'::text, 'late'::text, 'wrong'::text, 'cash'::text, 'quality'::text, 'handover'::text, 'other'::text]))) | "handover": pickup or delivery. An order outside Klopa is in klopa_cases. |
| `text` | text | no | CHECK (((length(text) >= 5) AND (length(text) <= 400))) |  |
| `at` | timestamp with time zone | no |  |  |
| `status` | text | no | CHECK (((status = 'resolved'::text) = (answered_at IS NOT NULL))); CHECK (((status <> 'resolved'::text) OR (length(resolution) >= 3))); CHECK ((status = ANY (ARRAY['open'::text, 'progress'::text, 'resolved'::text]))) |  |
| `resolution` | text | no | CHECK (((status <> 'resolved'::text) OR (length(resolution) >= 3))); CHECK ((length(resolution) <= 400)) |  |
| `answered_at` | timestamp with time zone | yes | CHECK (((status = 'resolved'::text) = (answered_at IS NOT NULL))) |  |

Who may do what: manager and admin read complaints (SELECT, app_member); manager answers complaints, admin does not (UPDATE, app_member).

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

## customer_addresses

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `id` | uuid | no | PRIMARY KEY (id) |  |
| `user_id` | uuid | no | FOREIGN KEY (user_id) REFERENCES customers(user_id) ON DELETE CASCADE |  |
| `kind` | text | no | CHECK ((kind = ANY (ARRAY['home'::text, 'work'::text, 'other'::text]))) |  |
| `label` | text | no | CHECK ((length(label) <= 24)) |  |
| `city_id` | text | no | FOREIGN KEY (city_id) REFERENCES cities(id) |  |
| `address` | text | no | CHECK (((length(TRIM(BOTH FROM address)) >= 4) AND (length(TRIM(BOTH FROM address)) <= 100))) |  |
| `note` | text | no | CHECK ((length(note) <= 160)) |  |
| `lat` | double precision | no | CHECK (((lat >= (42)::double precision) AND (lat <= (46)::double precision))) |  |
| `lng` | double precision | no | CHECK (((lng >= (15)::double precision) AND (lng <= (20)::double precision))) |  |
| `created_at` | timestamp with time zone | no |  |  |
| `chosen_at` | timestamp with time zone | no |  | The address that was chosen last is the one in use. |

Who may do what: admin sees towns of customers (SELECT, app_member).

## customers

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `user_id` | uuid | no | PRIMARY KEY (user_id); FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE |  |
| `phone` | text | no | CHECK (((length(phone) >= 6) AND (length(phone) <= 20))) |  |
| `phone_key` | text | no | UNIQUE (phone_key); CHECK ((phone_key ~ '^[0-9]{6,18}$'::text)) | The same number always looks the same here. One number belongs to one customer. |
| `offers` | boolean | no |  | The customer allowed offers from shops. |
| `photo` | text | yes | CHECK (((photo ~~ 'data:image/jpeg;base64,%'::text) AND (length(photo) <= 60000))) | A small picture. Only the customer sees it. |
| `seen_at` | timestamp with time zone | no |  | When the customer last opened the notifications. |
| `created_at` | timestamp with time zone | no |  |  |
| `lang` | text | no | CHECK ((lang = ANY (ARRAY['bs'::text, 'en'::text]))) | The language of the last order, for emails. |
| `news_at` | timestamp with time zone | yes |  | When this person agreed to the newsletter. Empty: no newsletter. Apart from "offers", which are only messages of shops inside the app. |
| `news_key` | uuid | no | UNIQUE (news_key) | The secret part of the link that stops the newsletter without signing in. |

Who may do what: admin reads customers (SELECT, app_member).

## delivery_maps

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `branch_id` | uuid | no | PRIMARY KEY (branch_id); FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE |  |
| `lat` | double precision | no | CHECK (((lat >= (42)::double precision) AND (lat <= (46)::double precision))) |  |
| `lng` | double precision | no | CHECK (((lng >= (15)::double precision) AND (lng <= (20)::double precision))) |  |
| `rings` | jsonb | no | CHECK (((jsonb_typeof(rings) = 'object'::text) AND ((rings - ARRAY['1'::text, '2'::text, '3'::text]) = '{}'::jsonb))) | Like {"1": [[lat, lng], …]}. Where borders overlap, the lower number wins. |
| `version` | integer | no |  | Grows with every publishing, so two people cannot overwrite each other. |
| `published_at` | timestamp with time zone | no |  |  |

Who may do what: admin removes the map (DELETE, app_member); everybody reads the map of shops that deliver (SELECT, anon, authenticated); manager changes the map (UPDATE, app_member); manager publishes the first map (INSERT, app_member); staff read the map (SELECT, app_member).

## delivery_zones

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `branch_id` | uuid | no | PRIMARY KEY (branch_id, number); FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE |  |
| `number` | integer | no | PRIMARY KEY (branch_id, number); CHECK (((number >= 1) AND (number <= 3))) |  |
| `fee` | integer | no | CHECK (((fee >= 0) AND (fee <= 99999))) |  |
| `min_order` | integer | no | CHECK (((min_order >= 0) AND (min_order <= 999999))) |  |
| `minutes` | integer | no | CHECK (((minutes >= 0) AND (minutes <= 120))) | The drive. It is added to the preparation time. |
| `free_from` | integer | yes | CHECK (((free_from >= 1) AND (free_from <= 999999))) | Delivery is free from this amount. Empty: never. |
| `enabled` | boolean | no |  | The shop delivers in a zone only when it is switched on and has a border on the published map. Prices are kept while it is off. |

Who may do what: everybody reads the prices of shops that deliver (SELECT, anon, authenticated); manager adds zone prices (INSERT, app_member); manager changes zone prices (UPDATE, app_member); staff read zone prices (SELECT, app_member).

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
| `groups` | uuid[] | no | CHECK ((cardinality(groups) <= 20)) | Option groups of this dish, in this order. A group that does not exist any more is ignored. |
| `parts` | jsonb | no | CHECK (((jsonb_typeof(parts) = 'array'::text) AND (jsonb_array_length(parts) <= 30))) | Ingredients that a guest can leave out: list of {id, name_bs, name_en}. |

Who may do what: daily offer only when it is on (SELECT, anon, authenticated); everybody reads dishes of active shops (SELECT, anon, authenticated); manager adds dishes (INSERT, app_member); manager changes dishes (UPDATE, app_member); manager deletes dishes (DELETE, app_member); staff read dishes (SELECT, app_member).

## email_codes

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `user_id` | uuid | no | PRIMARY KEY (user_id, use); FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE |  |
| `use` | text | no | PRIMARY KEY (user_id, use); CHECK ((use = ANY (ARRAY['email'::text, 'password'::text]))) |  |
| `email` | text | no | CHECK (((char_length(email) >= 3) AND (char_length(email) <= 120))) |  |
| `hash` | text | no |  | Only a scrypt hash. Nobody can read the code from it. |
| `tries` | integer | no |  |  |
| `until` | timestamp with time zone | no |  |  |

Who may do what: closed for everybody except the server.

## favourite_alert_receivers

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `alert_id` | uuid | no | PRIMARY KEY (alert_id, user_id); FOREIGN KEY (alert_id) REFERENCES favourite_alerts(id) ON DELETE CASCADE |  |
| `user_id` | uuid | no | PRIMARY KEY (alert_id, user_id); FOREIGN KEY (user_id) REFERENCES customers(user_id) ON DELETE CASCADE |  |

Who may do what: closed for everybody except the server.

## favourite_alerts

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `id` | uuid | no | PRIMARY KEY (id) |  |
| `branch_id` | uuid | no | FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE |  |
| `kind` | text | no | CHECK ((kind = ANY (ARRAY['delivery'::text, 'sale'::text]))) |  |
| `dishes` | uuid[] | no |  |  |
| `at` | timestamp with time zone | no |  |  |

Who may do what: manager reads alerts (SELECT, app_member).

## favourites

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `user_id` | uuid | no | PRIMARY KEY (user_id, branch_id); FOREIGN KEY (user_id) REFERENCES customers(user_id) ON DELETE CASCADE |  |
| `branch_id` | uuid | no | PRIMARY KEY (user_id, branch_id); FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE |  |
| `created_at` | timestamp with time zone | no |  |  |

Who may do what: closed for everybody except the server.

## feedback

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `id` | uuid | no | PRIMARY KEY (id) |  |
| `branch_id` | uuid | no | FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE |  |
| `at` | timestamp with time zone | no |  |  |
| `text` | text | no | CHECK (((length(text) >= 5) AND (length(text) <= 400))) |  |
| `name` | text | no | CHECK ((length(name) <= 60)) |  |
| `phone` | text | no | CHECK ((length(phone) <= 20)) |  |

Who may do what: only the owner reads messages (SELECT, app_member).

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

## google_reviews

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `branch_id` | uuid | no | PRIMARY KEY (branch_id); FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE |  |
| `link` | text | no | CHECK (((link = ''::text) OR ((link ~~ 'https://%'::text) AND (length(link) <= 500)))) |  |
| `remind` | boolean | no |  | One notification in the app, an hour after a completed order. |

Who may do what: everybody opens the link of an active shop (SELECT, anon, authenticated); manager adds the link (INSERT, app_member); manager changes the link (UPDATE, app_member); manager reads the link (SELECT, app_member).

## invoice_shops

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `branch_id` | uuid | no | PRIMARY KEY (branch_id, month); FOREIGN KEY (branch_id) REFERENCES branches(id) |  |
| `month` | text | no | PRIMARY KEY (branch_id, month) |  |
| `invoice_id` | uuid | no | FOREIGN KEY (invoice_id) REFERENCES invoices(id) ON DELETE CASCADE |  |

Who may do what: admin prepares the shops of an invoice (INSERT, app_member); whoever reads the invoice sees its shops (SELECT, app_member).

## invoices

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `id` | uuid | no | PRIMARY KEY (id) |  |
| `branch_id` | uuid | yes | UNIQUE (branch_id, month); FOREIGN KEY (branch_id) REFERENCES branches(id); CHECK ((num_nonnulls(branch_id, business_id) = 1)) |  |
| `month` | text | no | UNIQUE (branch_id, month); UNIQUE (business_id, month); CHECK ((month ~ '^20[0-9]{2}-(0[1-9]\|1[0-2])$'::text)) |  |
| `status` | text | no | CHECK (
CASE
    WHEN (status = 'draft'::text) THEN (num_nonnulls(year, number, sent_at, sent_on, due_on, paid_on, vat_rate, net, vat, total, seller, buyer) = 0)
    ELSE (num_nulls(year, number, sent_at, sent_on, due_on, vat_rate, net, vat, total, seller, buyer) = 0)
END); CHECK (((status = 'paid'::text) = (paid_on IS NOT NULL))); CHECK (((shops IS NOT NULL) = ((business_id IS NOT NULL) AND (status <> 'draft'::text)))); CHECK ((status = ANY (ARRAY['draft'::text, 'sent'::text, 'paid'::text]))) |  |
| `lines` | jsonb | no | CHECK ((jsonb_typeof(lines) = 'array'::text)) |  |
| `year` | integer | yes | UNIQUE (year, number); CHECK (
CASE
    WHEN (status = 'draft'::text) THEN (num_nonnulls(year, number, sent_at, sent_on, due_on, paid_on, vat_rate, net, vat, total, seller, buyer) = 0)
    ELSE (num_nulls(year, number, sent_at, sent_on, due_on, vat_rate, net, vat, total, seller, buyer) = 0)
END) |  |
| `number` | integer | yes | UNIQUE (year, number); CHECK (
CASE
    WHEN (status = 'draft'::text) THEN (num_nonnulls(year, number, sent_at, sent_on, due_on, paid_on, vat_rate, net, vat, total, seller, buyer) = 0)
    ELSE (num_nulls(year, number, sent_at, sent_on, due_on, vat_rate, net, vat, total, seller, buyer) = 0)
END); CHECK ((number > 0)) | Counts from 1 in every year, without gaps. Shown as 001/2026. |
| `sent_at` | timestamp with time zone | yes | CHECK (
CASE
    WHEN (status = 'draft'::text) THEN (num_nonnulls(year, number, sent_at, sent_on, due_on, paid_on, vat_rate, net, vat, total, seller, buyer) = 0)
    ELSE (num_nulls(year, number, sent_at, sent_on, due_on, vat_rate, net, vat, total, seller, buyer) = 0)
END) |  |
| `sent_on` | date | yes | CHECK (
CASE
    WHEN (status = 'draft'::text) THEN (num_nonnulls(year, number, sent_at, sent_on, due_on, paid_on, vat_rate, net, vat, total, seller, buyer) = 0)
    ELSE (num_nulls(year, number, sent_at, sent_on, due_on, vat_rate, net, vat, total, seller, buyer) = 0)
END) |  |
| `due_on` | date | yes | CHECK (
CASE
    WHEN (status = 'draft'::text) THEN (num_nonnulls(year, number, sent_at, sent_on, due_on, paid_on, vat_rate, net, vat, total, seller, buyer) = 0)
    ELSE (num_nulls(year, number, sent_at, sent_on, due_on, vat_rate, net, vat, total, seller, buyer) = 0)
END) |  |
| `paid_on` | date | yes | CHECK (
CASE
    WHEN (status = 'draft'::text) THEN (num_nonnulls(year, number, sent_at, sent_on, due_on, paid_on, vat_rate, net, vat, total, seller, buyer) = 0)
    ELSE (num_nulls(year, number, sent_at, sent_on, due_on, vat_rate, net, vat, total, seller, buyer) = 0)
END); CHECK (((status = 'paid'::text) = (paid_on IS NOT NULL))) |  |
| `vat_rate` | integer | yes | CHECK (
CASE
    WHEN (status = 'draft'::text) THEN (num_nonnulls(year, number, sent_at, sent_on, due_on, paid_on, vat_rate, net, vat, total, seller, buyer) = 0)
    ELSE (num_nulls(year, number, sent_at, sent_on, due_on, vat_rate, net, vat, total, seller, buyer) = 0)
END); CHECK (((vat_rate >= 0) AND (vat_rate <= 100))) |  |
| `net` | integer | yes | CHECK ((total = (net + vat))); CHECK (
CASE
    WHEN (status = 'draft'::text) THEN (num_nonnulls(year, number, sent_at, sent_on, due_on, paid_on, vat_rate, net, vat, total, seller, buyer) = 0)
    ELSE (num_nulls(year, number, sent_at, sent_on, due_on, vat_rate, net, vat, total, seller, buyer) = 0)
END); CHECK ((net >= 0)) |  |
| `vat` | integer | yes | CHECK ((total = (net + vat))); CHECK (
CASE
    WHEN (status = 'draft'::text) THEN (num_nonnulls(year, number, sent_at, sent_on, due_on, paid_on, vat_rate, net, vat, total, seller, buyer) = 0)
    ELSE (num_nulls(year, number, sent_at, sent_on, due_on, vat_rate, net, vat, total, seller, buyer) = 0)
END); CHECK ((vat >= 0)) |  |
| `total` | integer | yes | CHECK ((total = (net + vat))); CHECK (
CASE
    WHEN (status = 'draft'::text) THEN (num_nonnulls(year, number, sent_at, sent_on, due_on, paid_on, vat_rate, net, vat, total, seller, buyer) = 0)
    ELSE (num_nulls(year, number, sent_at, sent_on, due_on, vat_rate, net, vat, total, seller, buyer) = 0)
END) |  |
| `seller` | jsonb | yes | CHECK (
CASE
    WHEN (status = 'draft'::text) THEN (num_nonnulls(year, number, sent_at, sent_on, due_on, paid_on, vat_rate, net, vat, total, seller, buyer) = 0)
    ELSE (num_nulls(year, number, sent_at, sent_on, due_on, vat_rate, net, vat, total, seller, buyer) = 0)
END) |  |
| `buyer` | jsonb | yes | CHECK (
CASE
    WHEN (status = 'draft'::text) THEN (num_nonnulls(year, number, sent_at, sent_on, due_on, paid_on, vat_rate, net, vat, total, seller, buyer) = 0)
    ELSE (num_nulls(year, number, sent_at, sent_on, due_on, vat_rate, net, vat, total, seller, buyer) = 0)
END) |  |
| `created_at` | timestamp with time zone | no |  |  |
| `business_id` | uuid | yes | UNIQUE (business_id, month); FOREIGN KEY (business_id) REFERENCES businesses(id); CHECK ((num_nonnulls(branch_id, business_id) = 1)); CHECK (((shops IS NOT NULL) = ((business_id IS NOT NULL) AND (status <> 'draft'::text)))) | Only on a shared invoice. Then each line says its shop, or none when it is for the whole company. |
| `shops` | jsonb | yes | CHECK (((shops IS NOT NULL) = ((business_id IS NOT NULL) AND (status <> 'draft'::text)))) | Only on a shared invoice that was sent: the shops with their names of that day. |

Who may do what: admin changes invoices (UPDATE, app_member); admin deletes drafts (DELETE, app_member); admin prepares invoices (INSERT, app_member); owner reads invoices that were sent, admin all (SELECT, app_member).

## klopa_case_steps

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `id` | uuid | no | PRIMARY KEY (id) |  |
| `case_id` | uuid | no | FOREIGN KEY (case_id) REFERENCES klopa_cases(id) ON DELETE CASCADE |  |
| `user_id` | uuid | no | FOREIGN KEY (user_id) REFERENCES users(id) |  |
| `at` | timestamp with time zone | no |  |  |
| `step` | text | no | CHECK (((step = 'take'::text) OR (length(TRIM(BOTH FROM text)) >= 3))); CHECK ((step = ANY (ARRAY['take'::text, 'answer'::text, 'note'::text, 'done'::text, 'reopen'::text]))) |  |
| `text` | text | no | CHECK (((step = 'take'::text) OR (length(TRIM(BOTH FROM text)) >= 3))); CHECK ((length(text) <= 400)) |  |

Who may do what: admin reads all steps, the shop the answers (SELECT, app_member); only admin adds steps to cases (INSERT, app_member).

## klopa_cases

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `id` | uuid | no | PRIMARY KEY (id) |  |
| `source` | text | no | CHECK (
CASE source
    WHEN 'customer'::text THEN (topic = ANY (ARRAY['outside'::text, 'site'::text, 'account'::text, 'other'::text]))
    ELSE (topic = ANY (ARRAY['site'::text, 'orders'::text, 'guest'::text, 'billing'::text, 'account'::text, 'other'::text]))
END); CHECK (((source = 'customer'::text) OR ((branch_id IS NOT NULL) AND (order_id IS NULL)))); CHECK ((source = ANY (ARRAY['customer'::text, 'shop'::text]))) |  |
| `user_id` | uuid | yes | FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL |  |
| `branch_id` | uuid | yes | FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE; FOREIGN KEY (order_id, branch_id) REFERENCES orders(id, branch_id) ON DELETE CASCADE; CHECK (((source = 'customer'::text) OR ((branch_id IS NOT NULL) AND (order_id IS NULL)))); CHECK (((order_id IS NULL) OR (branch_id IS NOT NULL))) |  |
| `order_id` | uuid | yes | UNIQUE (order_id); FOREIGN KEY (order_id, branch_id) REFERENCES orders(id, branch_id) ON DELETE CASCADE; CHECK (((source = 'customer'::text) OR ((branch_id IS NOT NULL) AND (order_id IS NULL)))); CHECK (((topic = 'outside'::text) = (order_id IS NOT NULL))); CHECK (((order_id IS NULL) OR (branch_id IS NOT NULL))) |  |
| `topic` | text | no | CHECK (
CASE source
    WHEN 'customer'::text THEN (topic = ANY (ARRAY['outside'::text, 'site'::text, 'account'::text, 'other'::text]))
    ELSE (topic = ANY (ARRAY['site'::text, 'orders'::text, 'guest'::text, 'billing'::text, 'account'::text, 'other'::text]))
END); CHECK (((topic = 'outside'::text) = (order_id IS NOT NULL))) | "outside": the shop asked the customer to order without Klopa. No shop ever sees what a customer sent to Klopa. "billing" is only for the owner. |
| `text` | text | no | CHECK (((length(TRIM(BOTH FROM text)) >= 5) AND (length(text) <= 1000))) |  |
| `at` | timestamp with time zone | no |  |  |
| `status` | text | no | CHECK (((status = 'resolved'::text) = (answered_at IS NOT NULL))); CHECK (((status <> 'resolved'::text) OR (length(resolution) >= 3))); CHECK ((status = ANY (ARRAY['open'::text, 'progress'::text, 'resolved'::text]))) |  |
| `taken_by` | uuid | yes | FOREIGN KEY (taken_by) REFERENCES users(id) |  |
| `resolution` | text | no | CHECK (((status <> 'resolved'::text) OR (length(resolution) >= 3))); CHECK ((length(resolution) <= 400)) | The last answer that the sender sees. The earlier ones are in klopa_case_steps. |
| `answered_at` | timestamp with time zone | yes | CHECK (((status = 'resolved'::text) = (answered_at IS NOT NULL))) | When it was solved. |

Who may do what: admin reads all, the shop its own (SELECT, app_member); only admin answers cases (UPDATE, app_member); the shop reports to klopa (INSERT, app_member).

## loyalty_cards

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `id` | uuid | no | UNIQUE (id, branch_id); PRIMARY KEY (id) |  |
| `branch_id` | uuid | no | UNIQUE (id, branch_id); FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE |  |
| `no` | text | no | UNIQUE (no); CHECK ((no ~ '^[0-9]{8}$'::text)) | Seven digits and a check digit, so a typing mistake never finds another guest. Changes when a lost card is replaced. |
| `old` | text[] | no |  | Earlier numbers. They do not work any more. |
| `secret` | uuid | no |  | Makes the code on the phone of the guest, which changes every minute. Nobody but the server may read it. |
| `customer_id` | uuid | yes | FOREIGN KEY (customer_id) REFERENCES customers(user_id) ON DELETE SET NULL; CHECK (((customer_id IS NULL) OR ((name = ''::text) AND (phone = ''::text) AND (phone_key = ''::text)))) |  |
| `name` | text | no | CHECK (((customer_id IS NULL) OR ((name = ''::text) AND (phone = ''::text) AND (phone_key = ''::text)))); CHECK ((length(name) <= 60)) |  |
| `phone` | text | no | CHECK (((customer_id IS NULL) OR ((name = ''::text) AND (phone = ''::text) AND (phone_key = ''::text)))); CHECK ((length(phone) <= 20)) |  |
| `phone_key` | text | no | CHECK (((customer_id IS NULL) OR ((name = ''::text) AND (phone = ''::text) AND (phone_key = ''::text)))); CHECK ((phone_key ~ '^[0-9]*$'::text)) |  |
| `status` | text | no | CHECK ((status = ANY (ARRAY['active'::text, 'blocked'::text, 'removed'::text]))) |  |
| `stamps` | integer | no | CHECK ((stamps >= 0)) |  |
| `visits` | integer | no | CHECK ((visits >= 0)) |  |
| `redeemed` | integer | no | CHECK ((redeemed >= 0)) |  |
| `saved` | integer | no | CHECK ((saved >= 0)) | The value of all used rewards, in feninga. |
| `last_at` | timestamp with time zone | yes |  |  |
| `joined_at` | timestamp with time zone | no |  |  |

Who may do what: staff read cards (SELECT, app_member).

## loyalty_checked

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `branch_id` | uuid | no | PRIMARY KEY (branch_id, alert); FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE |  |
| `alert` | text | no | PRIMARY KEY (branch_id, alert); CHECK ((length(alert) <= 60)) |  |
| `user_id` | uuid | yes | FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL |  |
| `at` | timestamp with time zone | no |  |  |

Who may do what: manager reads checked warnings (SELECT, app_member).

## loyalty_log

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `id` | uuid | no | PRIMARY KEY (id) |  |
| `branch_id` | uuid | no | UNIQUE (branch_id, n); FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE; FOREIGN KEY (card_id, branch_id) REFERENCES loyalty_cards(id, branch_id) ON DELETE CASCADE |  |
| `n` | integer | no | UNIQUE (branch_id, n) | A running number in the shop, so a missing line would be noticed. |
| `at` | timestamp with time zone | no |  |  |
| `card_id` | uuid | yes | FOREIGN KEY (card_id, branch_id) REFERENCES loyalty_cards(id, branch_id) ON DELETE CASCADE |  |
| `no` | text | no |  | The number of the card at that moment. |
| `what` | text | no | CHECK ((what = ANY (ARRAY['stamp'::text, 'manual'::text, 'plus'::text, 'minus'::text, 'reward'::text, 'back'::text, 'new'::text, 'block'::text, 'open'::text, 'swap'::text, 'remove'::text, 'undo'::text, 'rules'::text, 'refused'::text]))) |  |
| `role` | text | no | CHECK ((role = ANY (ARRAY['auto'::text, 'guest'::text, 'staff'::text, 'klopa'::text]))) | "auto": from an order. "guest": in the cart. "staff": a person of the shop. "klopa": Admin. |
| `user_id` | uuid | yes | FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL |  |
| `who` | text | no |  |  |
| `change` | integer | no |  |  |
| `stamps` | integer | yes |  | On the card after this line. |
| `bill` | text | no | CHECK ((length(bill) <= 20)) |  |
| `bill_key` | text | no |  | The number of the bill without spaces and signs, to find the same bill again. |
| `order_id` | uuid | yes | FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE SET NULL |  |
| `spent` | integer | yes |  |  |
| `value` | integer | yes |  |  |
| `why` | text | no | CHECK ((length(why) <= 200)) | A reason in words, or the name of a text for refused tries ("loy.no.code"). |
| `ref` | integer | yes |  | For "undo": the number of the line that was taken back. |
| `late` | boolean | no |  |  |
| `undone` | boolean | no |  |  |

Who may do what: staff read the log (SELECT, app_member).

## loyalty_rules

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `branch_id` | uuid | no | PRIMARY KEY (branch_id); FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE; FOREIGN KEY (dish_id, branch_id) REFERENCES dishes(id, branch_id) ON DELETE SET NULL (dish_id) |  |
| `earn_in` | text | no | CHECK ((earn_in = ANY (ARRAY['online'::text, 'venue'::text, 'both'::text]))) | "online": delivery and pickup, by itself when the money is received. "venue": the staff gives the stamp by hand. |
| `use_in` | text | no | CHECK ((use_in = ANY (ARRAY['online'::text, 'venue'::text, 'both'::text]))) |  |
| `goal` | integer | no | CHECK (((goal >= 3) AND (goal <= 12))) |  |
| `min_spend` | integer | no | CHECK ((min_spend >= 0)) | The smallest bill for a stamp, in feninga, without delivery and after a promo code. |
| `kind` | text | no | CHECK (
CASE kind
    WHEN 'dish'::text THEN (value = 0)
    WHEN 'percent'::text THEN ((dish_id IS NULL) AND ((value >= 1) AND (value <= 10000)))
    ELSE ((dish_id IS NULL) AND (value > 0))
END); CHECK ((kind = ANY (ARRAY['amount'::text, 'percent'::text, 'dish'::text]))) |  |
| `value` | integer | no | CHECK (
CASE kind
    WHEN 'dish'::text THEN (value = 0)
    WHEN 'percent'::text THEN ((dish_id IS NULL) AND ((value >= 1) AND (value <= 10000)))
    ELSE ((dish_id IS NULL) AND (value > 0))
END) | For "amount" in feninga, for "percent" in hundredths of a percent, for "dish" zero. |
| `dish_id` | uuid | yes | FOREIGN KEY (dish_id, branch_id) REFERENCES dishes(id, branch_id) ON DELETE SET NULL (dish_id); CHECK (
CASE kind
    WHEN 'dish'::text THEN (value = 0)
    WHEN 'percent'::text THEN ((dish_id IS NULL) AND ((value >= 1) AND (value <= 10000)))
    ELSE ((dish_id IS NULL) AND (value > 0))
END) | Empty for "dish" when that dish was deleted. Then the reward cannot be used until the owner chooses another one. |
| `need_code` | boolean | no |  |  |
| `need_bill` | boolean | no |  |  |
| `day_limit` | integer | no | CHECK (((day_limit >= 1) AND (day_limit <= 200))) | Stamps by hand for each worker and day. The owner has no limit. |

Who may do what: everybody reads the programme of an active shop (SELECT, anon, authenticated); staff read the rules (SELECT, app_member).

## loyalty_staff

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `branch_id` | uuid | no | PRIMARY KEY (branch_id, user_id); FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE |  |
| `user_id` | uuid | no | PRIMARY KEY (branch_id, user_id); FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE |  |
| `phone` | text | no | CHECK (((length(phone) >= 6) AND (length(phone) <= 20))) |  |
| `phone_key` | text | no | CHECK ((phone_key ~ '^[0-9]{6,18}$'::text)) |  |

Who may do what: owner reads phones of workers (SELECT, app_member).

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

## message_prices

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `from_count` | integer | no | PRIMARY KEY (from_count); CHECK (((from_count >= 1) AND (from_count <= 1000))) |  |
| `price` | integer | no | CHECK (((price >= 1) AND (price <= 999999))) |  |

Who may do what: admin adds prices of messages (INSERT, app_member); admin deletes prices of messages (DELETE, app_member); owners and admin read the prices of messages (SELECT, app_member).

## message_purchases

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `id` | uuid | no | PRIMARY KEY (id) | Made by the page, so a second tap does not buy twice. |
| `branch_id` | uuid | no | FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE |  |
| `count` | integer | no | CHECK (((count >= 1) AND (count <= 1000))) |  |
| `price` | integer | no | CHECK ((price >= 0)) |  |
| `user_id` | uuid | no | FOREIGN KEY (user_id) REFERENCES users(id) |  |
| `at` | timestamp with time zone | no |  |  |

Who may do what: owner and admin read what was bought (SELECT, app_member).

## message_receivers

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `message_id` | uuid | no | PRIMARY KEY (message_id, user_id); FOREIGN KEY (message_id) REFERENCES messages(id) ON DELETE CASCADE |  |
| `user_id` | uuid | no | PRIMARY KEY (message_id, user_id); FOREIGN KEY (user_id) REFERENCES customers(user_id) ON DELETE CASCADE |  |
| `read_at` | timestamp with time zone | yes |  |  |

Who may do what: closed for everybody except the server.

## message_stock

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `branch_id` | uuid | no | PRIMARY KEY (branch_id); FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE |  |
| `left_count` | integer | no | CHECK (((left_count >= 0) AND (left_count <= 1000000))) |  |

Who may do what: admin changes how many are left (UPDATE, app_member); admin gives messages (INSERT, app_member); manager sees how many are left (SELECT, app_member).

## messages

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `id` | uuid | no | PRIMARY KEY (id) |  |
| `branch_id` | uuid | no | FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE |  |
| `audience` | text | no | CHECK ((audience = ANY (ARRAY['all'::text, 'regular'::text, 'away'::text]))) |  |
| `title` | text | no | CHECK (((length(TRIM(BOTH FROM title)) >= 3) AND (length(TRIM(BOTH FROM title)) <= 50))) |  |
| `text` | text | no | CHECK (((length(TRIM(BOTH FROM text)) >= 5) AND (length(TRIM(BOTH FROM text)) <= 160))) |  |
| `code` | text | no | CHECK ((length(code) <= 20)) |  |
| `hidden` | boolean | no |  | Klopa took it away from the customers. The shop still sees it. |
| `user_id` | uuid | no | FOREIGN KEY (user_id) REFERENCES users(id) |  |
| `at` | timestamp with time zone | no |  |  |

Who may do what: admin hides messages (UPDATE, app_member); manager reads sent messages (SELECT, app_member).

## muted_shops

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `user_id` | uuid | no | PRIMARY KEY (user_id, branch_id); FOREIGN KEY (user_id) REFERENCES customers(user_id) ON DELETE CASCADE |  |
| `branch_id` | uuid | no | PRIMARY KEY (user_id, branch_id); FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE |  |
| `at` | timestamp with time zone | no |  |  |

Who may do what: closed for everybody except the server.

## newsletter_receivers

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `newsletter_id` | uuid | no | PRIMARY KEY (newsletter_id, user_id); FOREIGN KEY (newsletter_id) REFERENCES newsletters(id) ON DELETE CASCADE |  |
| `user_id` | uuid | no | PRIMARY KEY (newsletter_id, user_id); FOREIGN KEY (user_id) REFERENCES customers(user_id) ON DELETE CASCADE |  |
| `sent_at` | timestamp with time zone | yes |  |  |
| `tries` | integer | no |  |  |

Who may do what: closed for everybody except the server.

## newsletters

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `id` | uuid | no | PRIMARY KEY (id) |  |
| `title_bs` | text | no | CHECK (((length(TRIM(BOTH FROM title_bs)) >= 3) AND (length(TRIM(BOTH FROM title_bs)) <= 80))) |  |
| `text_bs` | text | no | CHECK (((length(TRIM(BOTH FROM text_bs)) >= 10) AND (length(TRIM(BOTH FROM text_bs)) <= 3000))) |  |
| `title_en` | text | no | CHECK (((title_en = ''::text) = (text_en = ''::text))); CHECK ((length(title_en) <= 80)) |  |
| `text_en` | text | no | CHECK (((title_en = ''::text) = (text_en = ''::text))); CHECK ((length(text_en) <= 3000)) |  |
| `branch_id` | uuid | yes | FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE SET NULL | The button opens this shop. Empty: the home page. |
| `user_id` | uuid | no | FOREIGN KEY (user_id) REFERENCES users(id) |  |
| `created_at` | timestamp with time zone | no |  |  |
| `started_at` | timestamp with time zone | yes |  |  |

Who may do what: closed for everybody except the server.

## opening_hours

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `branch_id` | uuid | no | PRIMARY KEY (branch_id, weekday); FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE |  |
| `weekday` | integer | no | PRIMARY KEY (branch_id, weekday); CHECK (((weekday >= 0) AND (weekday <= 6))) | 0 = Sunday. A day without a row is closed. |
| `opens` | time without time zone | no | CHECK ((closes <> opens)) |  |
| `closes` | time without time zone | no | CHECK ((closes <> opens)) | Earlier than "opens" means the next day, for example 18:00 to 02:00. |

Who may do what: everybody reads hours of active shops (SELECT, anon, authenticated); manager adds hours (INSERT, app_member); manager deletes hours (DELETE, app_member); staff read hours (SELECT, app_member).

## option_groups

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `id` | uuid | no | UNIQUE (id, branch_id); PRIMARY KEY (id) |  |
| `branch_id` | uuid | no | UNIQUE (id, branch_id); FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE; FOREIGN KEY (original_id, branch_id) REFERENCES option_groups(id, branch_id) ON DELETE CASCADE |  |
| `name_bs` | text | no | CHECK (((length(TRIM(BOTH FROM name_bs)) >= 2) AND (length(TRIM(BOTH FROM name_bs)) <= 60))) |  |
| `name_en` | text | no | CHECK ((length(name_en) <= 60)) |  |
| `kind` | text | no | CHECK ((kind = ANY (ARRAY['single'::text, 'multi'::text]))) |  |
| `choices` | jsonb | no | CHECK (((jsonb_typeof(choices) = 'array'::text) AND ((jsonb_array_length(choices) >= 1) AND (jsonb_array_length(choices) <= 30)))) | List of {id, name_bs, name_en, price}. The price in feninga is added to the price of the dish. |
| `translations` | jsonb | no |  |  |
| `position` | integer | no |  |  |
| `draft` | boolean | no | CHECK (((original_id IS NULL) OR draft)) |  |
| `original_id` | uuid | yes | UNIQUE (original_id); FOREIGN KEY (original_id, branch_id) REFERENCES option_groups(id, branch_id) ON DELETE CASCADE; CHECK (((original_id IS NULL) OR draft)) |  |

Who may do what: everybody reads options of active shops (SELECT, anon, authenticated); manager adds options (INSERT, app_member); manager changes options (UPDATE, app_member); manager deletes options (DELETE, app_member); staff read options (SELECT, app_member).

## order_items

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `id` | uuid | no | PRIMARY KEY (id) |  |
| `order_id` | uuid | no | FOREIGN KEY (order_id, branch_id) REFERENCES orders(id, branch_id) ON DELETE CASCADE |  |
| `branch_id` | uuid | no | FOREIGN KEY (order_id, branch_id) REFERENCES orders(id, branch_id) ON DELETE CASCADE |  |
| `position` | integer | no |  |  |
| `dish_id` | uuid | yes |  | Only to find the dish again. It may be deleted already. |
| `name_bs` | text | no |  |  |
| `name_en` | text | no |  |  |
| `qty` | integer | no | CHECK (((qty >= 1) AND (qty <= 50))) |  |
| `unit` | integer | no | CHECK ((unit >= 0)) |  |
| `options` | jsonb | no |  |  |
| `without` | jsonb | no |  |  |
| `note` | text | no | CHECK ((length(note) <= 140)) |  |
| `allergens` | text[] | no |  |  |
| `choices` | jsonb | no | CHECK ((jsonb_typeof(choices) = 'object'::text)) | What was chosen in each option group, only to order the same again. |
| `left_out` | uuid[] | no |  |  |

Who may do what: staff read what was ordered (SELECT, app_member); staff write what was ordered (INSERT, app_member).

## order_log

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `id` | bigint | no | PRIMARY KEY (id) |  |
| `order_id` | uuid | no | FOREIGN KEY (order_id, branch_id) REFERENCES orders(id, branch_id) ON DELETE CASCADE |  |
| `branch_id` | uuid | no | FOREIGN KEY (order_id, branch_id) REFERENCES orders(id, branch_id) ON DELETE CASCADE |  |
| `at` | timestamp with time zone | no |  |  |
| `user_id` | uuid | yes | FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL |  |
| `who` | text | no |  |  |
| `what` | text | no | CHECK ((what = ANY (ARRAY['status'::text, 'time'::text, 'fixed'::text, 'note'::text, 'paid'::text, 'unpaid'::text, 'driver'::text, 'failed'::text, 'retry'::text]))) |  |
| `status` | text | yes |  |  |
| `text` | text | no | CHECK ((length(text) <= 200)) |  |

Who may do what: drivers write in their own name (INSERT, app_member); staff read the history of orders (SELECT, app_member); staff write in their own name (INSERT, app_member).

## order_rules

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `branch_id` | uuid | no | PRIMARY KEY (branch_id); FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE |  |
| `workflow` | text | no | CHECK (((workflow = 'full'::text) OR (NOT (screens && ARRAY['kitchen'::text, 'driver'::text])))); CHECK ((workflow = ANY (ARRAY['simple'::text, 'full'::text]))) | simple: new, in progress, completed. full: also accepted and ready. |
| `screens` | text[] | no | CHECK (((workflow = 'full'::text) OR (NOT (screens && ARRAY['kitchen'::text, 'driver'::text])))); CHECK ((screens <@ ARRAY['waiter'::text, 'kitchen'::text, 'driver'::text])) |  |
| `late_minutes` | integer | no | CHECK (((late_minutes >= 6) AND (late_minutes <= 120))) | After this many minutes an order at a table turns red. |
| `session_minutes` | integer | no | CHECK (((session_minutes >= 5) AND (session_minutes <= 720))) |  |
| `call_pause` | integer | no | CHECK (((call_pause >= 0) AND (call_pause <= 600))) | Seconds before the same table can call again. |
| `order_pause` | integer | no | CHECK (((order_pause >= 0) AND (order_pause <= 600))) |  |
| `remind_minutes` | integer | no | CHECK (((escalate_minutes >= remind_minutes) AND (close_minutes >= escalate_minutes))); CHECK (((remind_minutes >= 1) AND (remind_minutes <= 120))) |  |
| `escalate_minutes` | integer | no | CHECK (((escalate_minutes >= remind_minutes) AND (close_minutes >= escalate_minutes))); CHECK (((escalate_minutes >= 1) AND (escalate_minutes <= 120))) |  |
| `close_minutes` | integer | no | CHECK (((escalate_minutes >= remind_minutes) AND (close_minutes >= escalate_minutes))); CHECK (((close_minutes >= 1) AND (close_minutes <= 240))) | A call that nobody closes ends by itself after this many minutes. |
| `sound_online` | text | no | CHECK ((sound_online = ANY (ARRAY['chime'::text, 'bell'::text, 'knock'::text, 'marimba'::text, 'horn'::text]))) |  |
| `sound_table` | text | no | CHECK ((sound_table = ANY (ARRAY['chime'::text, 'bell'::text, 'knock'::text, 'marimba'::text, 'horn'::text]))) |  |
| `sound_call` | text | no | CHECK ((sound_call = ANY (ARRAY['chime'::text, 'bell'::text, 'knock'::text, 'marimba'::text, 'horn'::text]))) |  |
| `pickup_minutes` | integer | no | CHECK (((pickup_minutes >= 6) AND (pickup_minutes <= 120))) | After this many minutes a pickup order turns red. |
| `timed` | boolean | no |  | With short steps a pickup order completes by itself when its time is over. |

Who may do what: manager adds order rules (INSERT, app_member); manager changes order rules (UPDATE, app_member); staff read order rules (SELECT, app_member).

## orders

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `id` | uuid | no | UNIQUE (id, branch_id); PRIMARY KEY (id) |  |
| `branch_id` | uuid | no | UNIQUE (branch_id, number); UNIQUE (id, branch_id); FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE; FOREIGN KEY (branch_id, table_id) REFERENCES shop_tables(branch_id, id) ON DELETE SET NULL (table_id) |  |
| `number` | integer | yes | UNIQUE (branch_id, number); CHECK (((kind = 'order'::text) = (number IS NOT NULL))) | Shown as K-1001. Every shop counts for itself. |
| `kind` | text | no | CHECK (((kind = 'order'::text) = (number IS NOT NULL))); CHECK (((kind = 'order'::text) OR (source = 'guest'::text))); CHECK ((kind = ANY (ARRAY['order'::text, 'waiter'::text, 'bill'::text]))); CHECK (((channel = 'tables'::text) OR ((kind = 'order'::text) AND (length(name) >= 2) AND (phone_key <> ''::text)))) |  |
| `channel` | text | no | CHECK ((channel = ANY (ARRAY['tables'::text, 'pickup'::text, 'delivery'::text]))); CHECK (
CASE
    WHEN (channel = 'delivery'::text) THEN ((length(address) >= 4) AND (zone IS NOT NULL) AND (lat IS NOT NULL) AND (lng IS NOT NULL))
    ELSE ((address = ''::text) AND (zone IS NULL) AND (fee = 0) AND (driver = ''::text) AND (failed = ''::text) AND (status <> 'delivering'::text))
END); CHECK (((paid_at IS NULL) OR ((status = 'completed'::text) AND (channel <> 'tables'::text)))); CHECK (((channel = 'tables'::text) OR ((kind = 'order'::text) AND (length(name) >= 2) AND (phone_key <> ''::text)))) |  |
| `source` | text | no | CHECK (((kind = 'order'::text) OR (source = 'guest'::text))); CHECK ((source = ANY (ARRAY['guest'::text, 'staff'::text]))) |  |
| `table_id` | text | yes | FOREIGN KEY (branch_id, table_id) REFERENCES shop_tables(branch_id, id) ON DELETE SET NULL (table_id) |  |
| `table_name` | text | no |  | The number of the table when it was ordered, so old orders stay as they were. |
| `area` | text | no |  |  |
| `name` | text | no | CHECK ((length(name) <= 60)); CHECK (((channel = 'tables'::text) OR ((kind = 'order'::text) AND (length(name) >= 2) AND (phone_key <> ''::text)))) |  |
| `note` | text | no | CHECK ((length(note) <= 300)) |  |
| `status` | text | no | CHECK (
CASE
    WHEN (channel = 'delivery'::text) THEN ((length(address) >= 4) AND (zone IS NOT NULL) AND (lat IS NOT NULL) AND (lng IS NOT NULL))
    ELSE ((address = ''::text) AND (zone IS NULL) AND (fee = 0) AND (driver = ''::text) AND (failed = ''::text) AND (status <> 'delivering'::text))
END); CHECK (((paid_at IS NULL) OR ((status = 'completed'::text) AND (channel <> 'tables'::text)))); CHECK ((status = ANY (ARRAY['new'::text, 'accepted'::text, 'preparing'::text, 'ready'::text, 'delivering'::text, 'completed'::text, 'rejected'::text, 'unfulfilled'::text, 'cancelled'::text, 'noshow'::text]))); CHECK (((status <> 'unfulfilled'::text) OR ((reason IS NOT NULL) AND ((reason <> 'other'::text) OR (length(TRIM(BOTH FROM reason_text)) >= 3))))) | rejected: the shop said no to a new order. unfulfilled: the shop accepted it but could not do it. noshow: the customer did not take it or did not pay. cancelled: by the customer, before the shop answered. |
| `reason` | text | yes | CHECK ((reason = ANY (ARRAY['missing'::text, 'zone'::text, 'busy'::text, 'closing'::text, 'delivery'::text, 'other'::text]))); CHECK (((status <> 'unfulfilled'::text) OR ((reason IS NOT NULL) AND ((reason <> 'other'::text) OR (length(TRIM(BOTH FROM reason_text)) >= 3))))) | Why the shop declined or did not fulfil the order. The customer sees it. |
| `reason_text` | text | no | CHECK ((length(reason_text) <= 200)); CHECK (((status <> 'unfulfilled'::text) OR ((reason IS NOT NULL) AND ((reason <> 'other'::text) OR (length(TRIM(BOTH FROM reason_text)) >= 3))))) |  |
| `issue` | text | no | CHECK ((length(issue) <= 200)) | What the staff wrote when a completed order did not reach the guest. |
| `total` | integer | no | CHECK ((change_from >= total)); CHECK (((fee >= 0) AND (fee <= total))); CHECK ((total >= 0)) | In feninga. A copy: later changes of the menu do not change old orders. |
| `prep` | integer | yes | CHECK (((prep >= 1) AND (prep <= 600))) |  |
| `created_at` | timestamp with time zone | no |  |  |
| `taken_at` | timestamp with time zone | yes |  |  |
| `taken_by` | uuid | yes | FOREIGN KEY (taken_by) REFERENCES users(id) ON DELETE SET NULL |  |
| `taken_name` | text | no |  |  |
| `due_at` | timestamp with time zone | yes |  | When the food should be ready. An order at a table then completes by itself. |
| `closed_at` | timestamp with time zone | yes |  |  |
| `by_timer` | boolean | no |  | Closed by time and not by a person. |
| `guest_hash` | text | yes |  | Of the guest's device, so it can see the answer. Only a hash. |
| `once` | uuid | yes | UNIQUE (once) | Sent with every try of the same order. So a second tap never makes a second order. |
| `updated_at` | timestamp with time zone | no |  |  |
| `customer_id` | uuid | yes | FOREIGN KEY (customer_id) REFERENCES users(id) ON DELETE SET NULL | The account of the customer. Empty for a guest without an account and for orders that the staff entered. |
| `phone` | text | no | CHECK ((length(phone) <= 20)) |  |
| `phone_key` | text | no | CHECK ((length(phone_key) <= 18)); CHECK (((channel = 'tables'::text) OR ((kind = 'order'::text) AND (length(name) >= 2) AND (phone_key <> ''::text)))) |  |
| `scheduled_at` | timestamp with time zone | yes |  | The customer wants the food at this time. Empty: as soon as possible. |
| `change_from` | integer | yes | CHECK ((change_from >= total)) | The banknote that the customer will pay with, in feninga. |
| `missing` | uuid[] | no |  | Dishes that ran out, when the shop declined the order because of them. |
| `issue_type` | text | yes | CHECK ((issue_type = ANY (ARRAY['noAnswer'::text, 'absent'::text, 'wrongAddress'::text, 'refused'::text, 'payment'::text, 'other'::text]))) | What went wrong with the customer. The customer sees the kind, but not the text in "issue". |
| `paid_at` | timestamp with time zone | yes | CHECK (((paid_at IS NULL) OR ((status = 'completed'::text) AND (channel <> 'tables'::text)))) | When the staff confirmed the money of a pickup order. Klopa does not know who paid at a table. |
| `paid_by` | uuid | yes | FOREIGN KEY (paid_by) REFERENCES users(id) ON DELETE SET NULL |  |
| `address` | text | no | CHECK ((length(address) <= 160)); CHECK (
CASE
    WHEN (channel = 'delivery'::text) THEN ((length(address) >= 4) AND (zone IS NOT NULL) AND (lat IS NOT NULL) AND (lng IS NOT NULL))
    ELSE ((address = ''::text) AND (zone IS NULL) AND (fee = 0) AND (driver = ''::text) AND (failed = ''::text) AND (status <> 'delivering'::text))
END) | A copy from the moment of the order. Later changes of the saved address do not change it. |
| `address_note` | text | no | CHECK ((length(address_note) <= 160)) |  |
| `lat` | double precision | yes | CHECK (
CASE
    WHEN (channel = 'delivery'::text) THEN ((length(address) >= 4) AND (zone IS NOT NULL) AND (lat IS NOT NULL) AND (lng IS NOT NULL))
    ELSE ((address = ''::text) AND (zone IS NULL) AND (fee = 0) AND (driver = ''::text) AND (failed = ''::text) AND (status <> 'delivering'::text))
END) |  |
| `lng` | double precision | yes | CHECK (
CASE
    WHEN (channel = 'delivery'::text) THEN ((length(address) >= 4) AND (zone IS NOT NULL) AND (lat IS NOT NULL) AND (lng IS NOT NULL))
    ELSE ((address = ''::text) AND (zone IS NULL) AND (fee = 0) AND (driver = ''::text) AND (failed = ''::text) AND (status <> 'delivering'::text))
END) |  |
| `zone` | integer | yes | CHECK (
CASE
    WHEN (channel = 'delivery'::text) THEN ((length(address) >= 4) AND (zone IS NOT NULL) AND (lat IS NOT NULL) AND (lng IS NOT NULL))
    ELSE ((address = ''::text) AND (zone IS NULL) AND (fee = 0) AND (driver = ''::text) AND (failed = ''::text) AND (status <> 'delivering'::text))
END); CHECK (((zone >= 1) AND (zone <= 3))) |  |
| `zone_minutes` | integer | no | CHECK (((zone_minutes >= 0) AND (zone_minutes <= 120))) | The drive, as it was promised with the order. |
| `fee` | integer | no | CHECK (((fee >= 0) AND (fee <= total))); CHECK (
CASE
    WHEN (channel = 'delivery'::text) THEN ((length(address) >= 4) AND (zone IS NOT NULL) AND (lat IS NOT NULL) AND (lng IS NOT NULL))
    ELSE ((address = ''::text) AND (zone IS NULL) AND (fee = 0) AND (driver = ''::text) AND (failed = ''::text) AND (status <> 'delivering'::text))
END) | The delivery, in feninga. It is a part of the total. |
| `driver` | text | no | CHECK (
CASE
    WHEN (channel = 'delivery'::text) THEN ((length(address) >= 4) AND (zone IS NOT NULL) AND (lat IS NOT NULL) AND (lng IS NOT NULL))
    ELSE ((address = ''::text) AND (zone IS NULL) AND (fee = 0) AND (driver = ''::text) AND (failed = ''::text) AND (status <> 'delivering'::text))
END); CHECK ((length(driver) <= 60)) | The name of the person who drives. Free text, because not every driver has an account. |
| `failed` | text | no | CHECK (
CASE
    WHEN (channel = 'delivery'::text) THEN ((length(address) >= 4) AND (zone IS NOT NULL) AND (lat IS NOT NULL) AND (lng IS NOT NULL))
    ELSE ((address = ''::text) AND (zone IS NULL) AND (fee = 0) AND (driver = ''::text) AND (failed = ''::text) AND (status <> 'delivering'::text))
END); CHECK ((length(failed) <= 200)) | Why the delivery did not succeed. Empty again when they try once more. |
| `code` | text | no | CHECK (((code <> ''::text) OR (code_cut = 0))) | The promo code as it was written then. The code itself may be deleted later. |
| `code_cut` | integer | no | CHECK (((code <> ''::text) OR (code_cut = 0))); CHECK ((code_cut >= 0)) | The discount in feninga, already taken off "total". Zero for free delivery, where "fee" is zero. |
| `reward_card` | uuid | yes | FOREIGN KEY (reward_card) REFERENCES loyalty_cards(id) ON DELETE SET NULL | The card that paid the reward. |
| `reward_stamps` | integer | no | CHECK ((reward_stamps >= 0)) | Stamps that the reward took. Zero again when they went back to the card. |
| `reward_cut` | integer | no | CHECK ((reward_cut >= 0)) | The value of the reward in feninga, already taken off "total". |
| `reward_back` | boolean | no |  | The shop declined the order or the customer cancelled it, so the stamps are back on the card. |
| `stamped` | boolean | no |  | This order gave a stamp. |
| `via` | text | yes | CHECK ((via = ANY (ARRAY['banner'::text, 'brand'::text, 'featured'::text, 'delivery'::text, 'deals'::text]))) | The customer came to the shop from this paid place. Empty for all other orders. |

Who may do what: drivers move their deliveries (UPDATE, app_member); drivers read their deliveries (SELECT, app_member); staff add orders (INSERT, app_member); staff change orders (UPDATE, app_member); staff read orders (SELECT, app_member).

## packages

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `id` | text | no | PRIMARY KEY (id); CHECK ((id ~ '^[a-z]{2,20}$'::text)) |  |
| `name_bs` | text | no | CHECK (((length(TRIM(BOTH FROM name_bs)) >= 2) AND (length(TRIM(BOTH FROM name_bs)) <= 40))) |  |
| `name_en` | text | no | CHECK ((length(name_en) <= 40)) |  |
| `price` | integer | no | CHECK (((price >= 0) AND (price <= 999999))) | For new subscriptions. A shop that already pays keeps the price in its own line. |
| `services` | text[] | no | CHECK ((('menu'::text = ANY (services)) AND (services <@ ARRAY['menu'::text, 'languages'::text, 'orders'::text, 'tables'::text, 'reservations'::text, 'loyalty'::text, 'campaigns'::text, 'reviews'::text, 'reports'::text]))) | A change counts at once for every shop with this package. |
| `position` | integer | no |  |  |

Who may do what: admin changes packages (UPDATE, app_member); everybody reads packages (SELECT, anon, app_member, authenticated).

## password_emails

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `user_id` | uuid | no | PRIMARY KEY (user_id); FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE |  |
| `email` | text | no | CHECK (((char_length(email) >= 3) AND (char_length(email) <= 120))) |  |
| `confirmed_at` | timestamp with time zone | no |  |  |

Who may do what: closed for everybody except the server.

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

## plan_requests

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `id` | uuid | no | PRIMARY KEY (id) |  |
| `branch_id` | uuid | no | FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE |  |
| `kind` | text | no | CHECK ((kind = ANY (ARRAY['package'::text, 'on'::text, 'off'::text, 'function'::text]))) |  |
| `ref` | text | no | CHECK ((length(ref) <= 20)) |  |
| `user_id` | uuid | no | FOREIGN KEY (user_id) REFERENCES users(id) | Always an owner, because only owners may ask. |
| `at` | timestamp with time zone | no |  |  |
| `status` | text | no | CHECK (((status = 'pending'::text) = (answered_at IS NULL))); CHECK (((status <> 'rejected'::text) OR (answered_by IS NULL) OR (length(TRIM(BOTH FROM reason)) >= 3))); CHECK ((status = ANY (ARRAY['pending'::text, 'approved'::text, 'rejected'::text]))) |  |
| `answered_at` | timestamp with time zone | yes | CHECK (((status = 'pending'::text) = (answered_at IS NULL))) |  |
| `package_before` | text | yes | CHECK (((package_before = ''::text) OR (package_before ~ '^[a-z]{2,20}$'::text))) | Null: from before it was saved. |
| `answered_by` | uuid | yes | FOREIGN KEY (answered_by) REFERENCES users(id); CHECK (((status <> 'rejected'::text) OR (answered_by IS NULL) OR (length(TRIM(BOTH FROM reason)) >= 3))) | Null: it waits, or it is from before this was saved. |
| `reason` | text | no | CHECK (((status <> 'rejected'::text) OR (answered_by IS NULL) OR (length(TRIM(BOTH FROM reason)) >= 3))); CHECK ((length(reason) <= 300)) |  |

Who may do what: admin answers (UPDATE, app_member); owner and admin read requests (SELECT, app_member); owner asks (INSERT, app_member).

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
| `filters_off` | text[] | no | CHECK ((filters_off <@ ARRAY['open'::text, 'price'::text, 'promo'::text, 'prep'::text, 'cuisine'::text, 'halal'::text, 'vegetarian'::text, 'vegan'::text, 'gluten_free'::text, 'distance'::text, 'free'::text, 'delivery'::text, 'rating'::text])) | Filters of the home page that guests do not see. |
| `suggestions` | boolean | no |  | The light bulb on every page. Switch it off before real guests come. |

Who may do what: admin changes the rules (UPDATE, app_member); everybody reads the public switches (SELECT, anon, authenticated); members read the rules (SELECT, app_member).

## promo_codes

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `id` | uuid | no | PRIMARY KEY (id) |  |
| `branch_id` | uuid | no | UNIQUE (branch_id, code); FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE |  |
| `code` | text | no | UNIQUE (branch_id, code); CHECK ((code ~ '^[A-Z0-9ČĆŠŽĐ]{3,20}$'::text)) |  |
| `kind` | text | no | CHECK (
CASE kind
    WHEN 'delivery'::text THEN ((value = 0) AND (place = 'online'::text))
    WHEN 'percent'::text THEN ((value >= 1) AND (value <= 10000))
    ELSE ((value > 0) AND (min_order >= value))
END); CHECK (((most IS NULL) OR (kind = 'percent'::text))); CHECK ((kind = ANY (ARRAY['percent'::text, 'amount'::text, 'delivery'::text]))) |  |
| `value` | integer | no | CHECK (
CASE kind
    WHEN 'delivery'::text THEN ((value = 0) AND (place = 'online'::text))
    WHEN 'percent'::text THEN ((value >= 1) AND (value <= 10000))
    ELSE ((value > 0) AND (min_order >= value))
END) | For "amount" in feninga, for "percent" in hundredths of a percent (1000 is 10 %). |
| `most` | integer | yes | CHECK (((most IS NULL) OR (kind = 'percent'::text))); CHECK ((most > 0)) | The greatest discount of a percentage, in feninga. |
| `min_order` | integer | no | CHECK (
CASE kind
    WHEN 'delivery'::text THEN ((value = 0) AND (place = 'online'::text))
    WHEN 'percent'::text THEN ((value >= 1) AND (value <= 10000))
    ELSE ((value > 0) AND (min_order >= value))
END); CHECK ((min_order >= 0)) |  |
| `place` | text | no | CHECK (
CASE kind
    WHEN 'delivery'::text THEN ((value = 0) AND (place = 'online'::text))
    WHEN 'percent'::text THEN ((value >= 1) AND (value <= 10000))
    ELSE ((value > 0) AND (min_order >= value))
END); CHECK ((place = ANY (ARRAY['online'::text, 'venue'::text, 'both'::text]))) | "online": delivery and pickup. "venue": orders from a table. |
| `until` | date | yes |  | The last day on which it works. |
| `uses_limit` | integer | yes | CHECK ((uses_limit > 0)) |  |
| `once` | boolean | no |  |  |
| `shown` | boolean | no |  | On the page of the shop. Otherwise only people who got it from the shop know it. |
| `active` | boolean | no |  |  |
| `created_at` | timestamp with time zone | no |  |  |
| `loyal` | boolean | no |  | Only for guests with an active loyalty card of this shop. |

Who may do what: everybody reads the codes that a shop shows (SELECT, anon, authenticated); manager adds codes (INSERT, app_member); manager changes codes (UPDATE, app_member); manager deletes codes (DELETE, app_member); staff read codes (SELECT, app_member).

## rate_limits

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `key` | text | no | PRIMARY KEY (key) |  |
| `count` | integer | no |  |  |
| `until` | timestamp with time zone | no |  |  |

Who may do what: closed for everybody except the server.

## reviews

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `id` | uuid | no | PRIMARY KEY (id) |  |
| `order_id` | uuid | no | UNIQUE (order_id); FOREIGN KEY (order_id, branch_id) REFERENCES orders(id, branch_id) ON DELETE CASCADE |  |
| `branch_id` | uuid | no | FOREIGN KEY (order_id, branch_id) REFERENCES orders(id, branch_id) ON DELETE CASCADE |  |
| `customer_id` | uuid | yes | FOREIGN KEY (customer_id) REFERENCES users(id) ON DELETE SET NULL |  |
| `name` | text | no | CHECK (((length(name) >= 1) AND (length(name) <= 60))) | As guests see it: the first name and one letter, "Ana M.". A copy. |
| `stars` | integer | no | CHECK (((stars >= 1) AND (stars <= 5))) |  |
| `text` | text | no | CHECK ((length(text) <= 300)) |  |
| `at` | timestamp with time zone | no |  |  |
| `reply` | text | no | CHECK (((reply = ''::text) = (replied_at IS NULL))); CHECK ((length(reply) <= 300)) | The answer of the shop. It is written once. |
| `replied_at` | timestamp with time zone | yes | CHECK (((reply = ''::text) = (replied_at IS NULL))) |  |

Who may do what: everybody reads reviews of active shops (SELECT, anon, authenticated); manager answers once (UPDATE, app_member); manager reads reviews (SELECT, app_member).

## service_history

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `id` | uuid | no | PRIMARY KEY (id) |  |
| `branch_id` | uuid | no | FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE; FOREIGN KEY (request_id, branch_id) REFERENCES service_requests(id, branch_id) |  |
| `at` | timestamp with time zone | no |  |  |
| `services_before` | text[] | no |  |  |
| `listed_before` | boolean | no |  |  |
| `services` | text[] | no |  |  |
| `listed` | boolean | no |  |  |
| `user_id` | uuid | yes | FOREIGN KEY (user_id) REFERENCES users(id) | Null: from before it was saved, and not certain. |
| `request_id` | uuid | yes | FOREIGN KEY (request_id, branch_id) REFERENCES service_requests(id, branch_id) | Null: published without a request, or not known when complete is false. |
| `complete` | boolean | no |  | False: from before people and requests were saved here. |

Who may do what: admin writes the history (INSERT, app_member); staff see the history (SELECT, app_member).

## service_prices

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `service` | text | no | PRIMARY KEY (service); CHECK ((service = ANY (ARRAY['menu'::text, 'languages'::text, 'orders'::text, 'tables'::text, 'reservations'::text, 'loyalty'::text, 'campaigns'::text, 'reviews'::text, 'reports'::text]))) |  |
| `price` | integer | no | CHECK (((price >= 0) AND (price <= 999999))) |  |

Who may do what: admin changes prices of services (UPDATE, app_member); staff read prices of services (SELECT, app_member).

## service_requests

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `branch_id` | uuid | no | UNIQUE (id, branch_id); FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE |  |
| `services` | text[] | no | CHECK (((cardinality(services) >= 1) AND (services <@ ARRAY['menu'::text, 'reservations'::text, 'tables'::text, 'pickup'::text, 'delivery'::text]))) |  |
| `listed` | boolean | no |  |  |
| `user_id` | uuid | no | FOREIGN KEY (user_id) REFERENCES users(id) |  |
| `at` | timestamp with time zone | no |  |  |
| `package` | text | yes | CHECK (((package = ''::text) OR (package ~ '^[a-z]{2,20}$'::text))) |  |
| `id` | uuid | no | UNIQUE (id, branch_id); PRIMARY KEY (id) |  |
| `status` | text | no | CHECK ((((status = 'pending'::text) = (decided_at IS NULL)) AND ((status = 'pending'::text) = (decided_by IS NULL)))); CHECK (((status <> 'rejected'::text) OR (length(TRIM(BOTH FROM reason)) >= 3))); CHECK ((status = ANY (ARRAY['pending'::text, 'approved'::text, 'rejected'::text, 'replaced'::text]))) |  |
| `role` | text | yes | CHECK ((role = ANY (ARRAY['owner'::text, 'manager'::text, 'admin'::text]))) | Null: from before it was saved, and not certain. |
| `services_before` | text[] | yes |  | What was published when the shop asked. Null: from before it was saved. |
| `listed_before` | boolean | yes |  |  |
| `package_before` | text | yes | CHECK (((package_before = ''::text) OR (package_before ~ '^[a-z]{2,20}$'::text))) | Null: from before it was saved, or somebody asked who does not see prices. |
| `package_published` | text | yes | CHECK (((package_published = ''::text) OR (package_published ~ '^[a-z]{2,20}$'::text))) |  |
| `decided_by` | uuid | yes | FOREIGN KEY (decided_by) REFERENCES users(id); CHECK ((((status = 'pending'::text) = (decided_at IS NULL)) AND ((status = 'pending'::text) = (decided_by IS NULL)))) | Admin, or for a replaced one the person whose request took its place. |
| `decided_at` | timestamp with time zone | yes | CHECK ((((status = 'pending'::text) = (decided_at IS NULL)) AND ((status = 'pending'::text) = (decided_by IS NULL)))) |  |
| `reason` | text | no | CHECK (((status <> 'rejected'::text) OR (length(TRIM(BOTH FROM reason)) >= 3))); CHECK ((length(reason) <= 300)) |  |

Who may do what: a new request replaces the waiting one (UPDATE, app_member); admin answers requests (UPDATE, app_member); manager asks for services (INSERT, app_member); managers see requests (SELECT, app_member).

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

## shop_billing

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `branch_id` | uuid | no | PRIMARY KEY (branch_id); FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE |  |
| `free_until` | date | yes |  | The last free day. Without a row there is no free period. |
| `functions_off` | text[] | no | CHECK ((functions_off <@ ARRAY['daily'::text, 'languages'::text, 'cash'::text, 'google'::text, 'promotions'::text, 'loyalty'::text, 'reports'::text, 'messages'::text, 'marketing'::text])) | Functions that Admin switched off although they are paid. |

Who may do what: admin changes the free period (UPDATE, app_member); admin sets the free period (INSERT, app_member); owner and admin read the free period (SELECT, app_member).

## shop_counts

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `branch_id` | uuid | no | PRIMARY KEY (branch_id, day, what); FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE |  |
| `day` | date | no | PRIMARY KEY (branch_id, day, what) |  |
| `what` | text | no | PRIMARY KEY (branch_id, day, what); CHECK ((what = ANY (ARRAY['rate'::text, 'google'::text, 'menu'::text, 'qr'::text]))) |  |
| `n` | integer | no | CHECK ((n >= 0)) |  |

Who may do what: manager reads the numbers (SELECT, app_member).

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

## shop_note_steps

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `id` | uuid | no | PRIMARY KEY (id) |  |
| `note_id` | uuid | no | FOREIGN KEY (note_id) REFERENCES shop_notes(id) ON DELETE CASCADE |  |
| `user_id` | uuid | no | FOREIGN KEY (user_id) REFERENCES users(id) |  |
| `at` | timestamp with time zone | no |  |  |
| `step` | text | no | CHECK (((step = 'take'::text) OR (length(TRIM(BOTH FROM text)) >= 3))); CHECK ((step = ANY (ARRAY['take'::text, 'note'::text, 'next'::text, 'done'::text, 'reopen'::text, 'wrong'::text]))) |  |
| `text` | text | no | CHECK (((step = 'take'::text) OR (length(TRIM(BOTH FROM text)) >= 3))); CHECK ((length(text) <= 300)) |  |

Who may do what: only admin adds steps (INSERT, app_member); only admin reads steps (SELECT, app_member).

## shop_notes

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `id` | uuid | no | PRIMARY KEY (id) |  |
| `branch_id` | uuid | no | FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE |  |
| `kind` | text | no | CHECK ((kind = ANY (ARRAY['call'::text, 'message'::text, 'email'::text, 'visit'::text, 'unknown'::text, 'note'::text]))); CHECK (((kind <> 'note'::text) OR ((state IS NULL) AND (contact_at IS NULL) AND (person_id IS NULL) AND (person_name = ''::text)))) |  |
| `text` | text | no | CHECK (((length(text) >= 1) AND (length(text) <= 1000))) |  |
| `user_id` | uuid | no | FOREIGN KEY (user_id) REFERENCES users(id) |  |
| `at` | timestamp with time zone | no |  |  |
| `state` | text | yes | CHECK ((((NOT (state IS DISTINCT FROM 'done'::text)) = (done_at IS NOT NULL)) AND ((done_at IS NULL) = (done_by IS NULL)) AND ((done_at IS NULL) OR (length(TRIM(BOTH FROM outcome)) >= 3)))); CHECK (((state IS NULL) OR (state = 'wrong'::text) OR (contact_at IS NULL) OR (person_id IS NOT NULL) OR (length(TRIM(BOTH FROM person_name)) >= 2))); CHECK (((kind <> 'note'::text) OR ((state IS NULL) AND (contact_at IS NULL) AND (person_id IS NULL) AND (person_name = ''::text)))); CHECK ((state = ANY (ARRAY['open'::text, 'done'::text, 'wrong'::text]))) | Null: a plain note, or a contact from before the state was saved. |
| `contact_at` | timestamp with time zone | yes | CHECK (((state IS NULL) OR (state = 'wrong'::text) OR (contact_at IS NULL) OR (person_id IS NOT NULL) OR (length(TRIM(BOTH FROM person_name)) >= 2))); CHECK (((kind <> 'note'::text) OR ((state IS NULL) AND (contact_at IS NULL) AND (person_id IS NULL) AND (person_name = ''::text)))) | When the shop called or wrote. Null: from before it was saved. "at" is when it was written down. |
| `person_id` | uuid | yes | FOREIGN KEY (person_id) REFERENCES users(id); CHECK (((state IS NULL) OR (state = 'wrong'::text) OR (contact_at IS NULL) OR (person_id IS NOT NULL) OR (length(TRIM(BOTH FROM person_name)) >= 2))); CHECK ((((person_id IS NULL) = (person_role IS NULL)) AND ((person_id IS NULL) OR (person_name = ''::text)))); CHECK (((kind <> 'note'::text) OR ((state IS NULL) AND (contact_at IS NULL) AND (person_id IS NULL) AND (person_name = ''::text)))) |  |
| `person_role` | text | yes | CHECK ((((person_id IS NULL) = (person_role IS NULL)) AND ((person_id IS NULL) OR (person_name = ''::text)))); CHECK ((person_role = ANY (ARRAY['owner'::text, 'manager'::text, 'waiter'::text, 'kitchen'::text, 'driver'::text]))) | The role in the shop on that day. |
| `person_name` | text | no | CHECK (((state IS NULL) OR (state = 'wrong'::text) OR (contact_at IS NULL) OR (person_id IS NOT NULL) OR (length(TRIM(BOTH FROM person_name)) >= 2))); CHECK ((((person_id IS NULL) = (person_role IS NULL)) AND ((person_id IS NULL) OR (person_name = ''::text)))); CHECK ((length(person_name) <= 60)); CHECK (((kind <> 'note'::text) OR ((state IS NULL) AND (contact_at IS NULL) AND (person_id IS NULL) AND (person_name = ''::text)))) | The name that a person without an account gave. Nobody confirmed it. |
| `taken_by` | uuid | yes | FOREIGN KEY (taken_by) REFERENCES users(id) |  |
| `next_step` | text | no | CHECK ((length(next_step) <= 300)) |  |
| `outcome` | text | no | CHECK ((((NOT (state IS DISTINCT FROM 'done'::text)) = (done_at IS NOT NULL)) AND ((done_at IS NULL) = (done_by IS NULL)) AND ((done_at IS NULL) OR (length(TRIM(BOTH FROM outcome)) >= 3)))); CHECK ((length(outcome) <= 300)) |  |
| `done_by` | uuid | yes | FOREIGN KEY (done_by) REFERENCES users(id); CHECK ((((NOT (state IS DISTINCT FROM 'done'::text)) = (done_at IS NOT NULL)) AND ((done_at IS NULL) = (done_by IS NULL)) AND ((done_at IS NULL) OR (length(TRIM(BOTH FROM outcome)) >= 3)))) |  |
| `done_at` | timestamp with time zone | yes | CHECK ((((NOT (state IS DISTINCT FROM 'done'::text)) = (done_at IS NOT NULL)) AND ((done_at IS NULL) = (done_by IS NULL)) AND ((done_at IS NULL) OR (length(TRIM(BOTH FROM outcome)) >= 3)))) |  |

Who may do what: only admin adds notes (INSERT, app_member); only admin deletes plain notes (DELETE, app_member); only admin moves contacts (UPDATE, app_member); only admin reads notes (SELECT, app_member).

## shop_notices

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `branch_id` | uuid | no | PRIMARY KEY (branch_id); FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE |  |
| `text_bs` | text | no | CHECK ((length(text_bs) <= 120)) |  |
| `text_en` | text | no | CHECK ((length(text_en) <= 120)) |  |
| `place` | text | no | CHECK ((place = ANY (ARRAY['online'::text, 'venue'::text, 'both'::text]))) |  |

Who may do what: everybody reads the message of an active shop (SELECT, anon, authenticated); manager adds the message (INSERT, app_member); manager changes the message (UPDATE, app_member); manager reads the message (SELECT, app_member).

## shop_seen

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `user_id` | uuid | no | PRIMARY KEY (user_id, branch_id); FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE |  |
| `branch_id` | uuid | no | PRIMARY KEY (user_id, branch_id); FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE |  |
| `seen_at` | timestamp with time zone | no |  |  |

Who may do what: own first visit (INSERT, app_member); own last visit (SELECT, app_member); own next visit (UPDATE, app_member).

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

## subscription_lines

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `id` | uuid | no | PRIMARY KEY (id) |  |
| `branch_id` | uuid | no | FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE |  |
| `package` | text | yes | FOREIGN KEY (package) REFERENCES packages(id); CHECK ((num_nonnulls(package, service) = 1)) |  |
| `service` | text | yes | FOREIGN KEY (service) REFERENCES service_prices(service); CHECK ((num_nonnulls(package, service) = 1)) |  |
| `price` | integer | no | CHECK (((price >= 0) AND (price <= 999999))) |  |
| `from_day` | date | no | CHECK ((to_day > from_day)) |  |
| `to_day` | date | yes | CHECK ((to_day > from_day)) | The first day that is not paid any more. Empty: it goes on. |
| `stopped` | boolean | no |  | It ended because Klopa suspended the shop. It goes on when the shop is active again. |
| `created_at` | timestamp with time zone | no |  |  |

Who may do what: admin adds to the subscription (INSERT, app_member); admin changes the subscription (UPDATE, app_member); admin takes from the subscription (DELETE, app_member); owner and admin read the subscription (SELECT, app_member).

## suggestion_events

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `id` | uuid | no | PRIMARY KEY (id) |  |
| `suggestion_id` | uuid | no | FOREIGN KEY (suggestion_id) REFERENCES suggestions(id) ON DELETE CASCADE |  |
| `at` | timestamp with time zone | no |  |  |
| `user_id` | uuid | no | FOREIGN KEY (user_id) REFERENCES users(id) |  |
| `what` | text | no | CHECK ((what = ANY (ARRAY['comment'::text, 'type'::text, 'priority'::text, 'status'::text, 'text'::text, 'why'::text, 'outcome'::text, 'version'::text]))) |  |
| `before` | text | no |  |  |
| `after` | text | no | CHECK ((length(after) <= 10000)) |  |

Who may do what: admin adds to the history of suggestions (INSERT, app_member); admin reads the history of suggestions (SELECT, app_member).

## suggestion_seen

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `user_id` | uuid | no | PRIMARY KEY (user_id, suggestion_id); FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE |  |
| `suggestion_id` | uuid | no | PRIMARY KEY (user_id, suggestion_id); FOREIGN KEY (suggestion_id) REFERENCES suggestions(id) ON DELETE CASCADE |  |
| `seen_at` | timestamp with time zone | no |  |  |

Who may do what: admin moves the own mark (UPDATE, app_member); admin sets the own mark (INSERT, app_member); own mark (SELECT, app_member).

## suggestions

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `id` | uuid | no | PRIMARY KEY (id) | Made by the page, so a second tap does not save twice. |
| `number` | integer | no | UNIQUE (number) |  |
| `at` | timestamp with time zone | no |  |  |
| `portal` | text | no | CHECK ((portal = ANY (ARRAY['web'::text, 'business'::text, 'admin'::text]))) |  |
| `target` | text | no | CHECK ((target = ANY (ARRAY['element'::text, 'section'::text, 'page'::text]))) |  |
| `place` | text | no | CHECK (((length(TRIM(BOTH FROM place)) >= 1) AND (length(TRIM(BOTH FROM place)) <= 300))) | Where it is, in words: the page, the section and the element. |
| `url` | text | no | CHECK ((length(url) <= 600)) |  |
| `selector` | text | no | CHECK ((length(selector) <= 600)) | How the page finds the element again. Empty for a whole page. |
| `code` | text | no | CHECK ((length(code) <= 300)) | The tag and classes of the element, for whoever changes the code. |
| `viewer` | text | no | CHECK ((viewer = ANY (ARRAY[''::text, 'guest'::text, 'customer'::text, 'owner'::text, 'manager'::text, 'waiter'::text, 'kitchen'::text, 'driver'::text, 'admin'::text]))) | As whom the page was open. Not who wrote it. |
| `branch_id` | uuid | yes | FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE SET NULL |  |
| `screen_width` | integer | yes | CHECK (((screen_width >= 1) AND (screen_width <= 20000))) |  |
| `screen_height` | integer | yes | CHECK (((screen_height >= 1) AND (screen_height <= 20000))) |  |
| `author` | text | no | CHECK (((length(TRIM(BOTH FROM author)) >= 2) AND (length(TRIM(BOTH FROM author)) <= 40))) | The typed name. It proves nothing, unless author_id says which Admin it was. |
| `author_id` | uuid | yes | FOREIGN KEY (author_id) REFERENCES users(id) ON DELETE SET NULL |  |
| `type` | text | no | CHECK ((type = ANY (ARRAY['look'::text, 'function'::text, 'text'::text, 'mistake'::text, 'idea'::text]))) |  |
| `priority` | text | no | CHECK ((priority = ANY (ARRAY['high'::text, 'medium'::text, 'low'::text]))) |  |
| `text` | text | no | CHECK (((length(TRIM(BOTH FROM text)) >= 3) AND (length(TRIM(BOTH FROM text)) <= 10000))) |  |
| `why` | text | no | CHECK ((length(why) <= 10000)) |  |
| `status` | text | no | CHECK (((status <> 'rejected'::text) OR (length(TRIM(BOTH FROM outcome)) >= 3))); CHECK ((status = ANY (ARRAY['new'::text, 'agreed'::text, 'progress'::text, 'done'::text, 'rejected'::text]))); CHECK (((version IS NULL) OR ((version >= 1) AND (status = 'done'::text)))) |  |
| `outcome` | text | no | CHECK (((status <> 'rejected'::text) OR (length(TRIM(BOTH FROM outcome)) >= 3))); CHECK ((length(outcome) <= 10000)) | What was done, or why it was rejected. |
| `version` | integer | yes | CHECK (((version IS NULL) OR ((version >= 1) AND (status = 'done'::text)))) | The number in the change log (src/i18n/changes.ts) with which it was done. |

Who may do what: admin adds suggestions (INSERT, app_member); admin changes suggestions (UPDATE, app_member); admin deletes suggestions (DELETE, app_member); admin reads suggestions (SELECT, app_member).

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
