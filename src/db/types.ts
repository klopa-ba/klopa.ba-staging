// Written by `npm run db:generate`. Do not change by hand.
import type { ColumnType, Generated } from "kysely";

type Timestamp = ColumnType<Date, Date | string, Date | string>;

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
  created_at: Generated<Timestamp>;
}

export interface BusinessTypes {
  id: string;
  name_bs: string;
  name_en: string;
  position: Generated<number>;
  active: Generated<boolean>;
}

export interface Businesses {
  id: Generated<string>;
  name: string;
  created_at: Generated<Timestamp>;
}

export interface Cities {
  id: string;
  name: string;
  position: Generated<number>;
  active: Generated<boolean>;
}

export interface Database {
  branch_services: BranchServices;
  branch_types: BranchTypes;
  branches: Branches;
  business_types: BusinessTypes;
  businesses: Businesses;
  cities: Cities;
}
