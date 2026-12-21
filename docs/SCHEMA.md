# Tables and columns

Written by `npm run db:generate` from the migrations. Do not change by hand.

## branch_services

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `branch_id` | uuid | no | PRIMARY KEY (branch_id, service); FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE |  |
| `service` | text | no | PRIMARY KEY (branch_id, service); CHECK ((service = ANY (ARRAY['menu'::text, 'reservations'::text, 'tables'::text, 'pickup'::text, 'delivery'::text]))) |  |
| `paused` | boolean | no |  |  |

Who may do what: everybody reads services of active shops (SELECT, anon, authenticated).

## branch_types

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `branch_id` | uuid | no | PRIMARY KEY (branch_id, type_id); FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE |  |
| `type_id` | text | no | PRIMARY KEY (branch_id, type_id); FOREIGN KEY (type_id) REFERENCES business_types(id) |  |

Who may do what: everybody reads types of active shops (SELECT, anon, authenticated).

## branches

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `id` | uuid | no | PRIMARY KEY (id) |  |
| `business_id` | uuid | no | FOREIGN KEY (business_id) REFERENCES businesses(id) |  |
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

Who may do what: everybody reads active shops (SELECT, anon, authenticated).

## business_types

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `id` | text | no | PRIMARY KEY (id) |  |
| `name_bs` | text | no |  |  |
| `name_en` | text | no |  |  |
| `position` | integer | no |  |  |
| `active` | boolean | no |  |  |

Who may do what: everybody reads active types (SELECT, anon, authenticated).

## businesses

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `id` | uuid | no | PRIMARY KEY (id) |  |
| `name` | text | no |  |  |
| `created_at` | timestamp with time zone | no |  |  |

Who may do what: closed for everybody except the server.

## cities

| Column | Type | Can be empty | Rules and links | Note |
|---|---|---|---|---|
| `id` | text | no | PRIMARY KEY (id) |  |
| `name` | text | no |  |  |
| `position` | integer | no |  |  |
| `active` | boolean | no |  |  |

Who may do what: everybody reads active towns (SELECT, anon, authenticated).
