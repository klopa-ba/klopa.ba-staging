// Written by `npm run db:generate`. Do not change by hand.
import type { ColumnType, Generated } from "kysely";

type Timestamp = ColumnType<Date, Date | string, Date | string>;
type GeneratedTimestamp = ColumnType<Date, Date | string | undefined, Date | string>;

export interface AdAttempts {
  id: Generated<string>;
  branch_id: string;
  kind: string;
  place: string;
  text: string;
  times: Generated<number>;
  status: Generated<string>;
  at: GeneratedTimestamp;
  answered_at: Timestamp | null;
}

export interface AdBanners {
  id: Generated<string>;
  branch_id: string | null;
  city_id: string | null;
  active: Generated<boolean>;
  title_bs: string;
  title_en: Generated<string>;
  text_bs: Generated<string>;
  text_en: Generated<string>;
  art: Generated<string>;
  color: string;
  photo: Uint8Array | null;
  created_at: GeneratedTimestamp;
}

export interface AdBlocks {
  branch_id: string;
  at: GeneratedTimestamp;
}

export interface AdCampaigns {
  id: string;
  branch_id: string;
  kind: string;
  pos: number;
  days: number;
  price: number;
  want_at: Timestamp;
  status: Generated<string>;
  asked_at: GeneratedTimestamp;
  answered_at: Timestamp | null;
  from_at: Timestamp | null;
  to_at: Timestamp | null;
  paused_at: Timestamp | null;
  stopped_at: Timestamp | null;
  by_klopa: Generated<boolean>;
  note: Generated<string>;
  reason: Generated<string>;
  banner_id: string | null;
  asked_by: string | null;
  answered_by: string | null;
  automatic: Generated<boolean>;
  asked: unknown | null;
  approved: unknown | null;
}

export interface AdCounts {
  branch_id: string;
  day: string;
  kind: string;
  views: Generated<number>;
  clicks: Generated<number>;
}

export interface AdPlaces {
  kind: string;
  selling: Generated<boolean>;
  slots: number;
  prices: number[];
}

export interface AdSettings {
  id: Generated<boolean>;
  days: Generated<number[]>;
  auto: Generated<boolean>;
  guest_town: string | null;
  rows: Generated<string[]>;
  alerts_on: Generated<boolean>;
  alert_days: Generated<number>;
  alert_cut: Generated<number>;
  words: Generated<string[]>;
}

export interface AdTowns {
  city_id: string;
  banner_prices: number[] | null;
  rows: string[] | null;
}

export interface AdminSeen {
  user_id: string;
  seen_at: GeneratedTimestamp;
}

export interface Applications {
  id: Generated<string>;
  status: Generated<string>;
  name: string;
  owner: string;
  company: Generated<string>;
  phone: string;
  address: string;
  city_id: string;
  description: Generated<string>;
  types: string[];
  services: string[];
  listed: Generated<boolean>;
  branch_id: string | null;
  created_at: GeneratedTimestamp;
  decided_at: Timestamp | null;
  decided_by: string | null;
  reason: Generated<string>;
  cleared_at: Timestamp | null;
}

export interface AuditLog {
  id: Generated<string>;
  at: GeneratedTimestamp;
  user_id: string;
  business_id: string | null;
  action: string;
  details: Generated<unknown>;
  branch_id: string | null;
}

export interface BillingSettings {
  id: Generated<boolean>;
  name: Generated<string>;
  address: Generated<string>;
  jib: Generated<string>;
  vat_no: Generated<string>;
  account: Generated<string>;
  bank: Generated<string>;
  email: Generated<string>;
  due_days: Generated<number>;
  vat_on: Generated<boolean>;
  vat_rate: Generated<number>;
  free_months: Generated<number>;
}

export interface BookingBlocks {
  id: Generated<string>;
  branch_id: string;
  starts_at: Timestamp;
  ends_at: Timestamp;
}

export interface BookingRules {
  branch_id: string;
  auto: Generated<boolean>;
  seats: Generated<number>;
  hold_minutes: Generated<number>;
  max_guests: Generated<number>;
  lead_minutes: Generated<number>;
  soon_minutes: Generated<number>;
  grid_size: Generated<number>;
}

export interface BookingTables {
  booking_id: string;
  branch_id: string;
  table_id: string;
  position: Generated<number>;
}

export interface Bookings {
  id: Generated<string>;
  branch_id: string;
  at: Timestamp;
  duration: number;
  guests: number;
  name: string;
  phone: Generated<string>;
  phone_key: Generated<string>;
  note: Generated<string>;
  area: Generated<string>;
  status: string;
  source: string;
  reason: string | null;
  closed_by: string | null;
  seated_at: Timestamp | null;
  completed_at: Timestamp | null;
  created_at: GeneratedTimestamp;
  answered_at: Timestamp | null;
  secret_hash: string | null;
  email: Generated<string>;
  lang: Generated<string>;
}

export interface BranchCuisines {
  branch_id: string;
  cuisine_id: string;
}

export interface BranchFoods {
  branch_id: string;
  food_id: string;
}

export interface BranchServices {
  branch_id: string;
  service: string;
  paused: Generated<boolean>;
}

export interface BranchTypes {
  branch_id: string;
  type_id: string;
}

export interface Branches {
  id: Generated<string>;
  business_id: string;
  city_id: string;
  slug: string;
  name: string;
  description_bs: Generated<string>;
  description_en: Generated<string>;
  address: string;
  phone: string;
  logo_text: Generated<string>;
  color: Generated<string>;
  status: Generated<string>;
  listed: Generated<boolean>;
  created_at: GeneratedTimestamp;
  cover_color: Generated<string>;
  art: Generated<string[]>;
  languages: Generated<string[]>;
  halal: Generated<boolean>;
  prep_minutes: Generated<number>;
  paused: Generated<string[]>;
  accepting: Generated<boolean>;
  instagram: Generated<string>;
  facebook: Generated<string>;
}

export interface BusinessBilling {
  business_id: string;
  together: Generated<boolean>;
  company: Generated<string>;
  address: Generated<string>;
  jib: Generated<string>;
  vat_no: Generated<string>;
  email: Generated<string>;
}

export interface BusinessTypes {
  id: string;
  name_bs: string;
  name_en: string;
  position: Generated<number>;
  active: Generated<boolean>;
  many_bs: Generated<string>;
  many_en: Generated<string>;
  art: Generated<string>;
  foods: Generated<string[]>;
}

export interface Businesses {
  id: Generated<string>;
  name: string;
  created_at: GeneratedTimestamp;
}

export interface CashDays {
  branch_id: string;
  day: string;
  counted: number;
  note: Generated<string>;
  closed_at: GeneratedTimestamp;
  user_id: string | null;
  who: Generated<string>;
}

export interface Cities {
  id: string;
  name: string;
  position: Generated<number>;
  active: Generated<boolean>;
}

export interface ClosedDays {
  branch_id: string;
  day: string;
  label: Generated<string>;
}

export interface ComplaintSteps {
  id: Generated<string>;
  complaint_id: string;
  user_id: string;
  at: GeneratedTimestamp;
  step: string;
  text: Generated<string>;
}

export interface Complaints {
  id: Generated<string>;
  order_id: string;
  branch_id: string;
  customer_id: string | null;
  subject: string;
  text: string;
  at: GeneratedTimestamp;
  status: Generated<string>;
  resolution: Generated<string>;
  answered_at: Timestamp | null;
}

export interface Credentials {
  id: string;
  account_id: string;
  provider_id: string;
  user_id: string;
  access_token: string | null;
  refresh_token: string | null;
  id_token: string | null;
  access_token_expires_at: Timestamp | null;
  refresh_token_expires_at: Timestamp | null;
  scope: string | null;
  password: string | null;
  created_at: GeneratedTimestamp;
  updated_at: GeneratedTimestamp;
}

export interface CuisineTypes {
  id: string;
  name_bs: string;
  name_en: Generated<string>;
  position: Generated<number>;
  active: Generated<boolean>;
}

export interface CustomerAddresses {
  id: Generated<string>;
  user_id: string;
  kind: string;
  label: Generated<string>;
  city_id: string;
  address: string;
  note: Generated<string>;
  lat: number;
  lng: number;
  created_at: GeneratedTimestamp;
  chosen_at: GeneratedTimestamp;
}

export interface Customers {
  user_id: string;
  phone: string;
  phone_key: string;
  offers: Generated<boolean>;
  photo: string | null;
  seen_at: GeneratedTimestamp;
  created_at: GeneratedTimestamp;
  lang: Generated<string>;
  news_at: Timestamp | null;
  news_key: Generated<string>;
}

export interface DeliveryMaps {
  branch_id: string;
  lat: number;
  lng: number;
  rings: Generated<unknown>;
  version: Generated<number>;
  published_at: GeneratedTimestamp;
}

export interface DeliveryZones {
  branch_id: string;
  number: number;
  fee: number;
  min_order: number;
  minutes: number;
  free_from: number | null;
  enabled: Generated<boolean>;
}

export interface DishPrices {
  id: Generated<string>;
  dish_id: string;
  price: number;
  since: GeneratedTimestamp;
  until: Timestamp | null;
}

export interface Dishes {
  id: Generated<string>;
  branch_id: string;
  category_id: string | null;
  name_bs: string;
  name_en: Generated<string>;
  description_bs: Generated<string>;
  description_en: Generated<string>;
  price: number;
  available: Generated<boolean>;
  recommended: Generated<boolean>;
  allergens: Generated<string[]>;
  labels: Generated<string[]>;
  position: Generated<number>;
  created_at: GeneratedTimestamp;
  updated_at: GeneratedTimestamp;
  highlight_bs: Generated<string>;
  highlight_en: Generated<string>;
  weekdays: number[] | null;
  old_price: number | null;
  draft: Generated<boolean>;
  original_id: string | null;
  art: Generated<string>;
  food_id: string | null;
  food_auto: Generated<boolean>;
  translations: Generated<unknown>;
  groups: Generated<string[]>;
  parts: Generated<unknown>;
}

export interface EmailCodes {
  user_id: string;
  use: string;
  email: string;
  hash: string;
  tries: Generated<number>;
  until: Timestamp;
}

export interface FavouriteAlertReceivers {
  alert_id: string;
  user_id: string;
}

export interface FavouriteAlerts {
  id: Generated<string>;
  branch_id: string;
  kind: string;
  dishes: Generated<string[]>;
  at: GeneratedTimestamp;
}

export interface Favourites {
  user_id: string;
  branch_id: string;
  created_at: GeneratedTimestamp;
}

export interface Feedback {
  id: Generated<string>;
  branch_id: string;
  at: GeneratedTimestamp;
  text: string;
  name: Generated<string>;
  phone: Generated<string>;
}

export interface FloorPlans {
  branch_id: string;
  floors: unknown;
  revision: Generated<number>;
}

export interface FoodTypes {
  id: string;
  name_bs: string;
  name_en: string;
  hint_bs: Generated<string>;
  hint_en: Generated<string>;
  art: string;
  arts: string[];
  active: Generated<boolean>;
  position: Generated<number>;
}

export interface GoogleReviews {
  branch_id: string;
  link: Generated<string>;
  remind: Generated<boolean>;
}

export interface InvoiceShops {
  branch_id: string;
  month: string;
  invoice_id: string;
}

export interface Invoices {
  id: Generated<string>;
  branch_id: string | null;
  month: string;
  status: Generated<string>;
  lines: unknown;
  year: number | null;
  number: number | null;
  sent_at: Timestamp | null;
  sent_on: string | null;
  due_on: string | null;
  paid_on: string | null;
  vat_rate: number | null;
  net: number | null;
  vat: number | null;
  total: number | null;
  seller: unknown | null;
  buyer: unknown | null;
  created_at: GeneratedTimestamp;
  business_id: string | null;
  shops: unknown | null;
}

export interface KlopaCaseSteps {
  id: Generated<string>;
  case_id: string;
  user_id: string;
  at: GeneratedTimestamp;
  step: string;
  text: Generated<string>;
}

export interface KlopaCases {
  id: Generated<string>;
  source: string;
  user_id: string | null;
  branch_id: string | null;
  order_id: string | null;
  topic: string;
  text: string;
  at: GeneratedTimestamp;
  status: Generated<string>;
  taken_by: string | null;
  resolution: Generated<string>;
  answered_at: Timestamp | null;
}

export interface LoyaltyCards {
  id: Generated<string>;
  branch_id: string;
  no: string;
  old: Generated<string[]>;
  secret: Generated<string>;
  customer_id: string | null;
  name: Generated<string>;
  phone: Generated<string>;
  phone_key: Generated<string>;
  status: Generated<string>;
  stamps: Generated<number>;
  visits: Generated<number>;
  redeemed: Generated<number>;
  saved: Generated<number>;
  last_at: Timestamp | null;
  joined_at: GeneratedTimestamp;
}

export interface LoyaltyChecked {
  branch_id: string;
  alert: string;
  user_id: string | null;
  at: GeneratedTimestamp;
}

export interface LoyaltyLog {
  id: Generated<string>;
  branch_id: string;
  n: Generated<number>;
  at: GeneratedTimestamp;
  card_id: string | null;
  no: Generated<string>;
  what: string;
  role: string;
  user_id: string | null;
  who: Generated<string>;
  change: Generated<number>;
  stamps: number | null;
  bill: Generated<string>;
  bill_key: Generated<string>;
  order_id: string | null;
  spent: number | null;
  value: number | null;
  why: Generated<string>;
  ref: number | null;
  late: Generated<boolean>;
  undone: Generated<boolean>;
}

export interface LoyaltyRules {
  branch_id: string;
  earn_in: Generated<string>;
  use_in: Generated<string>;
  goal: Generated<number>;
  min_spend: Generated<number>;
  kind: Generated<string>;
  value: Generated<number>;
  dish_id: string | null;
  need_code: Generated<boolean>;
  need_bill: Generated<boolean>;
  day_limit: Generated<number>;
}

export interface LoyaltyStaff {
  branch_id: string;
  user_id: string;
  phone: string;
  phone_key: string;
}

export interface Memberships {
  id: Generated<string>;
  user_id: string;
  business_id: string;
  branch_id: string | null;
  role: string;
  created_at: GeneratedTimestamp;
}

export interface MenuCategories {
  id: Generated<string>;
  branch_id: string;
  name_bs: string;
  name_en: Generated<string>;
  position: Generated<number>;
  draft: Generated<boolean>;
  original_id: string | null;
  translations: Generated<unknown>;
}

export interface MenuDrafts {
  branch_id: string;
  started_at: GeneratedTimestamp;
}

export interface MenuVersions {
  branch_id: string;
  saved_at: GeneratedTimestamp;
  menu: unknown;
}

export interface MessagePrices {
  from_count: number;
  price: number;
}

export interface MessagePurchases {
  id: string;
  branch_id: string;
  count: number;
  price: number;
  user_id: string;
  at: GeneratedTimestamp;
}

export interface MessageReceivers {
  message_id: string;
  user_id: string;
  read_at: Timestamp | null;
}

export interface MessageStock {
  branch_id: string;
  left_count: Generated<number>;
}

export interface Messages {
  id: string;
  branch_id: string;
  audience: string;
  title: string;
  text: string;
  code: Generated<string>;
  hidden: Generated<boolean>;
  user_id: string;
  at: GeneratedTimestamp;
}

export interface MutedShops {
  user_id: string;
  branch_id: string;
  at: GeneratedTimestamp;
}

export interface NewsletterReceivers {
  newsletter_id: string;
  user_id: string;
  sent_at: Timestamp | null;
  tries: Generated<number>;
}

export interface Newsletters {
  id: string;
  title_bs: string;
  text_bs: string;
  title_en: Generated<string>;
  text_en: Generated<string>;
  branch_id: string | null;
  user_id: string;
  created_at: GeneratedTimestamp;
  started_at: Timestamp | null;
}

export interface OpeningHours {
  branch_id: string;
  weekday: number;
  opens: string;
  closes: string;
}

export interface OptionGroups {
  id: Generated<string>;
  branch_id: string;
  name_bs: string;
  name_en: Generated<string>;
  kind: string;
  choices: unknown;
  translations: Generated<unknown>;
  position: Generated<number>;
  draft: Generated<boolean>;
  original_id: string | null;
}

export interface OrderItems {
  id: Generated<string>;
  order_id: string;
  branch_id: string;
  position: number;
  dish_id: string | null;
  name_bs: string;
  name_en: Generated<string>;
  qty: number;
  unit: number;
  options: Generated<unknown>;
  without: Generated<unknown>;
  note: Generated<string>;
  allergens: Generated<string[]>;
  choices: Generated<unknown>;
  left_out: Generated<string[]>;
}

export interface OrderLog {
  id: Generated<string>;
  order_id: string;
  branch_id: string;
  at: GeneratedTimestamp;
  user_id: string | null;
  who: Generated<string>;
  what: string;
  status: string | null;
  text: Generated<string>;
}

export interface OrderRules {
  branch_id: string;
  workflow: Generated<string>;
  screens: Generated<string[]>;
  late_minutes: Generated<number>;
  session_minutes: Generated<number>;
  call_pause: Generated<number>;
  order_pause: Generated<number>;
  remind_minutes: Generated<number>;
  escalate_minutes: Generated<number>;
  close_minutes: Generated<number>;
  sound_online: Generated<string>;
  sound_table: Generated<string>;
  sound_call: Generated<string>;
  pickup_minutes: Generated<number>;
  timed: Generated<boolean>;
}

export interface Orders {
  id: Generated<string>;
  branch_id: string;
  number: number | null;
  kind: string;
  channel: Generated<string>;
  source: string;
  table_id: string | null;
  table_name: Generated<string>;
  area: Generated<string>;
  name: Generated<string>;
  note: Generated<string>;
  status: Generated<string>;
  reason: string | null;
  reason_text: Generated<string>;
  issue: Generated<string>;
  total: Generated<number>;
  prep: number | null;
  created_at: GeneratedTimestamp;
  taken_at: Timestamp | null;
  taken_by: string | null;
  taken_name: Generated<string>;
  due_at: Timestamp | null;
  closed_at: Timestamp | null;
  by_timer: Generated<boolean>;
  guest_hash: string | null;
  once: string | null;
  updated_at: GeneratedTimestamp;
  customer_id: string | null;
  phone: Generated<string>;
  phone_key: Generated<string>;
  scheduled_at: Timestamp | null;
  change_from: number | null;
  missing: Generated<string[]>;
  issue_type: string | null;
  paid_at: Timestamp | null;
  paid_by: string | null;
  address: Generated<string>;
  address_note: Generated<string>;
  lat: number | null;
  lng: number | null;
  zone: number | null;
  zone_minutes: Generated<number>;
  fee: Generated<number>;
  driver: Generated<string>;
  failed: Generated<string>;
  code: Generated<string>;
  code_cut: Generated<number>;
  reward_card: string | null;
  reward_stamps: Generated<number>;
  reward_cut: Generated<number>;
  reward_back: Generated<boolean>;
  stamped: Generated<boolean>;
  via: string | null;
}

export interface Packages {
  id: string;
  name_bs: string;
  name_en: Generated<string>;
  price: number;
  services: string[];
  position: number;
}

export interface PasswordEmails {
  user_id: string;
  email: string;
  confirmed_at: GeneratedTimestamp;
}

export interface PhoneBlocks {
  id: Generated<string>;
  branch_id: string | null;
  phone_key: string;
  name: Generated<string>;
  note: Generated<string>;
  reported_at: Timestamp | null;
  user_id: string;
  at: GeneratedTimestamp;
}

export interface Photos {
  id: Generated<string>;
  branch_id: string;
  dish_id: string | null;
  small: Uint8Array;
  large: Uint8Array;
  created_at: GeneratedTimestamp;
}

export interface PlanRequests {
  id: Generated<string>;
  branch_id: string;
  kind: string;
  ref: string;
  user_id: string;
  at: GeneratedTimestamp;
  status: Generated<string>;
  answered_at: Timestamp | null;
  package_before: string | null;
  answered_by: string | null;
  reason: Generated<string>;
}

export interface PlatformAdmins {
  user_id: string;
}

export interface PlatformSettings {
  id: Generated<boolean>;
  radius_km: Generated<number>;
  late_minutes: Generated<number>;
  no_show_limit: Generated<number>;
  approve_new: Generated<boolean>;
  english: Generated<boolean>;
  filters_off: Generated<string[]>;
  suggestions: Generated<boolean>;
}

export interface PromoCodes {
  id: Generated<string>;
  branch_id: string;
  code: string;
  kind: string;
  value: Generated<number>;
  most: number | null;
  min_order: Generated<number>;
  place: Generated<string>;
  until: string | null;
  uses_limit: number | null;
  once: Generated<boolean>;
  shown: Generated<boolean>;
  active: Generated<boolean>;
  created_at: GeneratedTimestamp;
  loyal: Generated<boolean>;
}

export interface RateLimits {
  key: string;
  count: number;
  until: Timestamp;
}

export interface Reviews {
  id: Generated<string>;
  order_id: string;
  branch_id: string;
  customer_id: string | null;
  name: string;
  stars: number;
  text: Generated<string>;
  at: GeneratedTimestamp;
  reply: Generated<string>;
  replied_at: Timestamp | null;
}

export interface ServiceHistory {
  id: Generated<string>;
  branch_id: string;
  at: GeneratedTimestamp;
  services_before: string[];
  listed_before: boolean;
  services: string[];
  listed: boolean;
  user_id: string | null;
  request_id: string | null;
  complete: Generated<boolean>;
}

export interface ServicePrices {
  service: string;
  price: number;
}

export interface ServiceRequests {
  branch_id: string;
  services: string[];
  listed: boolean;
  user_id: string;
  at: GeneratedTimestamp;
  package: string | null;
  id: Generated<string>;
  status: Generated<string>;
  role: string | null;
  services_before: string[] | null;
  listed_before: boolean | null;
  package_before: string | null;
  package_published: string | null;
  decided_by: string | null;
  decided_at: Timestamp | null;
  reason: Generated<string>;
}

export interface Sessions {
  id: string;
  token: string;
  user_id: string;
  expires_at: Timestamp;
  ip_address: string | null;
  user_agent: string | null;
  created_at: GeneratedTimestamp;
  updated_at: GeneratedTimestamp;
}

export interface ShopBilling {
  branch_id: string;
  free_until: string | null;
  functions_off: Generated<string[]>;
}

export interface ShopCounts {
  branch_id: string;
  day: string;
  what: string;
  n: Generated<number>;
}

export interface ShopCrm {
  branch_id: string;
  person: Generated<string>;
  email: Generated<string>;
  company: Generated<string>;
  address: Generated<string>;
  jib: Generated<string>;
  vat_no: Generated<string>;
  remind_on: string | null;
  remind_text: Generated<string>;
}

export interface ShopNoteSteps {
  id: Generated<string>;
  note_id: string;
  user_id: string;
  at: GeneratedTimestamp;
  step: string;
  text: Generated<string>;
}

export interface ShopNotes {
  id: Generated<string>;
  branch_id: string;
  kind: string;
  text: string;
  user_id: string;
  at: GeneratedTimestamp;
  state: string | null;
  contact_at: Timestamp | null;
  person_id: string | null;
  person_role: string | null;
  person_name: Generated<string>;
  taken_by: string | null;
  next_step: Generated<string>;
  outcome: Generated<string>;
  done_by: string | null;
  done_at: Timestamp | null;
}

export interface ShopNotices {
  branch_id: string;
  text_bs: Generated<string>;
  text_en: Generated<string>;
  place: Generated<string>;
}

export interface ShopSeen {
  user_id: string;
  branch_id: string;
  seen_at: GeneratedTimestamp;
}

export interface ShopTables {
  branch_id: string;
  id: string;
  floor_id: string;
  area: string;
  name: string;
  seats: number;
  reservable: Generated<boolean>;
  shape: string;
  x: number;
  y: number;
  w: number;
  h: number;
  rot: Generated<number>;
  position: Generated<number>;
  code: Generated<string>;
  removed: Generated<boolean>;
}

export interface SubscriptionLines {
  id: Generated<string>;
  branch_id: string;
  package: string | null;
  service: string | null;
  price: number;
  from_day: string;
  to_day: string | null;
  stopped: Generated<boolean>;
  created_at: GeneratedTimestamp;
}

export interface SuggestionEvents {
  id: Generated<string>;
  suggestion_id: string;
  at: GeneratedTimestamp;
  user_id: string;
  what: string;
  before: Generated<string>;
  after: Generated<string>;
}

export interface SuggestionSeen {
  user_id: string;
  suggestion_id: string;
  seen_at: GeneratedTimestamp;
}

export interface Suggestions {
  id: string;
  number: Generated<number>;
  at: GeneratedTimestamp;
  portal: string;
  target: string;
  place: string;
  url: Generated<string>;
  selector: Generated<string>;
  code: Generated<string>;
  viewer: Generated<string>;
  branch_id: string | null;
  screen_width: number | null;
  screen_height: number | null;
  author: string;
  author_id: string | null;
  type: string;
  priority: string;
  text: string;
  why: Generated<string>;
  status: Generated<string>;
  outcome: Generated<string>;
  version: number | null;
}

export interface TwoFactors {
  id: string;
  user_id: string;
  secret: string;
  backup_codes: string;
  verified: boolean | null;
  failed_verification_count: number | null;
  locked_until: Timestamp | null;
}

export interface Users {
  id: string;
  name: string;
  email: string;
  email_verified: Generated<boolean>;
  image: string | null;
  username: string | null;
  display_username: string | null;
  two_factor_enabled: Generated<boolean | null>;
  disabled: Generated<boolean>;
  created_at: GeneratedTimestamp;
  updated_at: GeneratedTimestamp;
}

export interface Verifications {
  id: string;
  identifier: string;
  value: string;
  expires_at: Timestamp;
  created_at: GeneratedTimestamp;
  updated_at: GeneratedTimestamp;
}

export interface Database {
  ad_attempts: AdAttempts;
  ad_banners: AdBanners;
  ad_blocks: AdBlocks;
  ad_campaigns: AdCampaigns;
  ad_counts: AdCounts;
  ad_places: AdPlaces;
  ad_settings: AdSettings;
  ad_towns: AdTowns;
  admin_seen: AdminSeen;
  applications: Applications;
  audit_log: AuditLog;
  billing_settings: BillingSettings;
  booking_blocks: BookingBlocks;
  booking_rules: BookingRules;
  booking_tables: BookingTables;
  bookings: Bookings;
  branch_cuisines: BranchCuisines;
  branch_foods: BranchFoods;
  branch_services: BranchServices;
  branch_types: BranchTypes;
  branches: Branches;
  business_billing: BusinessBilling;
  business_types: BusinessTypes;
  businesses: Businesses;
  cash_days: CashDays;
  cities: Cities;
  closed_days: ClosedDays;
  complaint_steps: ComplaintSteps;
  complaints: Complaints;
  credentials: Credentials;
  cuisine_types: CuisineTypes;
  customer_addresses: CustomerAddresses;
  customers: Customers;
  delivery_maps: DeliveryMaps;
  delivery_zones: DeliveryZones;
  dish_prices: DishPrices;
  dishes: Dishes;
  email_codes: EmailCodes;
  favourite_alert_receivers: FavouriteAlertReceivers;
  favourite_alerts: FavouriteAlerts;
  favourites: Favourites;
  feedback: Feedback;
  floor_plans: FloorPlans;
  food_types: FoodTypes;
  google_reviews: GoogleReviews;
  invoice_shops: InvoiceShops;
  invoices: Invoices;
  klopa_case_steps: KlopaCaseSteps;
  klopa_cases: KlopaCases;
  loyalty_cards: LoyaltyCards;
  loyalty_checked: LoyaltyChecked;
  loyalty_log: LoyaltyLog;
  loyalty_rules: LoyaltyRules;
  loyalty_staff: LoyaltyStaff;
  memberships: Memberships;
  menu_categories: MenuCategories;
  menu_drafts: MenuDrafts;
  menu_versions: MenuVersions;
  message_prices: MessagePrices;
  message_purchases: MessagePurchases;
  message_receivers: MessageReceivers;
  message_stock: MessageStock;
  messages: Messages;
  muted_shops: MutedShops;
  newsletter_receivers: NewsletterReceivers;
  newsletters: Newsletters;
  opening_hours: OpeningHours;
  option_groups: OptionGroups;
  order_items: OrderItems;
  order_log: OrderLog;
  order_rules: OrderRules;
  orders: Orders;
  packages: Packages;
  password_emails: PasswordEmails;
  phone_blocks: PhoneBlocks;
  photos: Photos;
  plan_requests: PlanRequests;
  platform_admins: PlatformAdmins;
  platform_settings: PlatformSettings;
  promo_codes: PromoCodes;
  rate_limits: RateLimits;
  reviews: Reviews;
  service_history: ServiceHistory;
  service_prices: ServicePrices;
  service_requests: ServiceRequests;
  sessions: Sessions;
  shop_billing: ShopBilling;
  shop_counts: ShopCounts;
  shop_crm: ShopCrm;
  shop_note_steps: ShopNoteSteps;
  shop_notes: ShopNotes;
  shop_notices: ShopNotices;
  shop_seen: ShopSeen;
  shop_tables: ShopTables;
  subscription_lines: SubscriptionLines;
  suggestion_events: SuggestionEvents;
  suggestion_seen: SuggestionSeen;
  suggestions: Suggestions;
  two_factors: TwoFactors;
  users: Users;
  verifications: Verifications;
}
