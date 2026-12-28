"use server";
import { refresh } from "next/cache";
import { cookies, headers } from "next/headers";
import QRCode from "qrcode";
import { z } from "zod";
import { portalFor } from "@/config/portals";
import { contactNew, contactStep, contactTake } from "@/core/contacts";
import { companyData, customerBlock, filterSwitch, listEntry, listItem, listMove, listSwitch, note, platformRules, platformSwitch, reminder, requestRefusal, servicesPublished, servicesRequest, applicationRefusal } from "@/core/admin-input";
import { adminPassword, changedAccess, emailCode, forgotName, newAccount, newAdmin, newPassword, password, passwordEmail, resetByName, switchedAccount, switchedAdmin, type ActionResult } from "@/core/accounts";
import { approval, blockedTime, bookingRef, bookingRules, chosenTables, guestBooking, pause, phoneBlock, refusal, staffBooking, visit } from "@/core/bookings";
import { agreedPrices, companyBilling, companyName, ownerName, freePeriod, functionSwitch, invoiceLine, invoiceLineOff, invoiceMonth, invoicePaid, invoiceRef, klopaCompany, planAnswer, planAsk, planChange, priceList, vatSwitch } from "@/core/billing-input";
import { category, dailyDish, dish, optionGroup } from "@/core/menu-input";
import { codeCheck, codePlace, codeRef, promoCode, shopNotice } from "@/core/code-input";
import type { Deal } from "@/core/codes";
import { askCode, checkCode, details, firstDetails, googleStart, heart, myOffers, myPassword, myPhoto, resetByEmail, signInPassword } from "@/core/customer";
import { accepting, cashClose, cashDay, changedTable, guestCall, guestOrder, lateLimit, myOrder, newTables, orderAccept, orderFail, orderFix, orderNote, orderRef, orderReject, orderStep, outcomeFix, onlineOrder, qrRules, screens, sound, staffOrder, tableRef, timedSwitch, unpaid, workflow } from "@/core/order-input";
import { address, addressRef, driverName, failedDelivery, zoneMap, zonePrices, zoneSwitch } from "@/core/delivery-input";
import { alertCheck, cardFix, cardSet, handStamp, lineUndo, loyaltyRules, myCardRef, newCard, workerPhone } from "@/core/loyalty-input";
import { messageBalance, messageHide, messageMute, messagePrices, messagesBuy, messageSend } from "@/core/message-input";
import * as ads from "@/core/marketing-input";
import type { Line } from "@/core/orders";
import { caseStep, customerCase, newComplaint, shopCase } from "@/core/cases";
import { googleSetup, newFeedback, newReview, reviewReply, shopVisit } from "@/core/review-input";
import { changedSuggestion, handSuggestion, newSuggestion, suggestionComment, suggestionRef } from "@/core/suggestions";
import { languageOnly, languageSwitch, translationForm } from "@/core/languages";
import { application, closedDay, newShop, openingHours, shopDetails, shopKinds, shopStatus } from "@/core/shop";
import { isLang, LANG_COOKIE, type TextKey } from "@/i18n/texts";
import { rulesLine } from "@/ui/loyalty-text";
import { getAdmin, getAdminPassword, getCustomer, getMember, getReadyCustomer } from "./access";
import { changeAccess, createAccount, createAdmin, NotAllowed, Refused, setAdminPassword, setPassword, switchAccount, switchAdmin } from "./accounts";
import { addContact, stepContact, takeContact } from "./contacts";
import { addNote, askServices, closeRequest, deleteNote, finishReminder, publishServices, saveCompany, setReminder } from "./admin-shops";
import { deleteApplication, mayApply, rejectApplication, sendApplication } from "./applications";
import { answerPlan, askPlan, saveFree, saveKlopa, savePlan, savePriceList, savePrices, switchFunction, switchVat } from "./billing";
import { addByStaff, blockPhone, blockTime, chooseTables, freeTime, pauseService, refuseBooking, reportPhone, saveApproval, saveRules as saveBookingRules, unblockPhone, visitStep } from "./bookings";
import { closeCashDay, openCashDay } from "./cash";
import { askForCode, markMySeen, saveFirstDetails, saveMyDetails, saveMyOffers, saveMyPhoto, setHeart, signInWithCode } from "./customer";
import { startGoogle } from "./google";
import { cancelMyOrder, orderOnline, sameAgain } from "./customer-orders";
import { deleteEntry, moveEntry, saveEntry, switchEntry } from "./catalog";
import { addClosedDay, createShop, removeClosedDay, saveDetails, saveHours, saveKinds, setStatus } from "./manage-shops";
import { checkCode as checkPromo, deleteCode, saveCode, saveCodePlace, saveNotice } from "./codes";
import { decideCustomer } from "./customers";
import { chooseAddress, deleteAddress, publishMap, saveAddress, saveZonePrices, switchZone } from "./delivery";
import { cancelMine, reserve } from "./guest-bookings";
import { callFromTable, endVisit, orderFromTable, tableDevice } from "./guest-orders";
import { renameCompany, renameOwner } from "./companies";
import { addInvoiceLine, deleteInvoice, prepareInvoices, removeInvoiceLine, saveCompanyBilling, sendInvoice, sendInvoices, setInvoicePaid } from "./invoices";
import { saveTranslations, switchLanguage, translateByList } from "./languages";
import { deleteCategory, deleteDish, deleteGroup, moveCategory, saveCategory, saveDaily, saveDish, saveGroup, setAvailable, setRecommended } from "./menu";
import { allowed, visitorAddress } from "./limits";
import { addCard, checkAlert, fixStamps, giveByHand, saveRules as saveLoyaltyRules, saveWorkerPhone, setCard, showCard, undoLine } from "./loyalty";
import { discardDraft, publishDraft, restoreMenu, startDraft } from "./menu-draft";
import { acceptOrder, addOrderNote, assignDriver, collectCash, failDelivery, failOrder, fixOrder, fixOutcome, moreTime, orderByStaff, rejectOrder, retryDelivery, saveLate, saveQrRules, saveScreens, saveSound, saveTimed, setAccepting, setWorkflow, stepOrder, uncollectCash } from "./orders";
import { allowAds, answerAttempt, saveWords } from "./guard";
import { approveAd, askAd, countSeen, deleteOwnBanner, moveAd, moveRowOf, pauseAd, rejectAd, sameRows, saveAdPrices, saveAlertRules, saveAuto, saveCampaign, saveGuestTown, saveOwnBanner, stopAd, switchOwnBanner } from "./marketing";
import { buyMessages, hideMessage, muteShop, saveMessagePrices, sendMessage, setBalance } from "./messages";
import { readLatest, type LatestNews } from "./latest-news";
import { markSeen } from "./overview";
import { sendCase, sendComplaint, sendShopCase, stepCase, stepComplaint } from "./cases";
import { myNews, newsKey, newsletter, newsletterRef } from "@/core/newsletter";
import { continueNewsletter, deleteNewsletter, saveMyNews, saveNewsletter, startNewsletter, stopNews, testNewsletter, type Step } from "./newsletter";
import { countVisit, replyToReview, saveGoogle, sendFeedback, writeReview } from "./reviews";
import { deletePhoto, dishPhoto, newPhoto, photoPlace, savePhoto } from "./photos";
import { markShopSeen } from "./shop-news";
import { saveRules, switchFilter, switchSetting } from "./settings";
import { addSuggestion, changeSuggestion, commentSuggestion, deleteSuggestion, markSuggestionSeen, sendSuggestion } from "./suggestions";
import { addTables, changeTable, deleteTable, newCode } from "./tables";
import { askCustomerCode, askPasswordEmail, askStaffCode, confirmPasswordEmail, removePasswordEmail, resetCustomerPassword, resetStaffPassword, saveMyPassword, signInWithPassword } from "./password";
import { usesGoogle } from "./account-kind";
import { changeOwnPassword, confirmCode, signIn, signOut, startProtection } from "./sign-in";

/* Everything here can be called by anybody from the internet. So each action checks the person and the input itself. */

type Protection = ActionResult & { picture?: string; key?: string; backupCodes?: string[] };

const text = (data: FormData, name: string) => {
  const value = data.get(name);
  return typeof value === "string" ? value.slice(0, 200) : "";
};
const portal = async () => portalFor((await headers()).get("host"));

export async function signInAction(_: ActionResult, data: FormData): Promise<ActionResult> {
  const where = await portal();
  if (where === "web") return { error: "error.notAllowed" };
  const result = await signIn(where, text(data, "username"), text(data, "password"));
  if ("error" in result) return result;
  return { go: result.needsCode ? "/sign-in/code" : "/" };
}

export async function confirmCodeAction(_: ActionResult, data: FormData): Promise<ActionResult> {
  const result = await confirmCode(text(data, "code"));
  return "error" in result ? result : { go: "/" };
}

export async function signOutAction(): Promise<ActionResult> {
  await signOut();
  return { go: "/sign-in" };
}

export async function startProtectionAction(_: Protection, data: FormData): Promise<Protection> {
  const me = await getAdminPassword();
  if (!me || me.protected) return { go: "/" };
  const result = await startProtection(me, text(data, "password"));
  if (result.error !== undefined) return { error: result.error };
  return {
    picture: await QRCode.toDataURL(result.uri, { margin: 1, width: 440 }),
    key: new URL(result.uri).searchParams.get("secret") ?? "",
    backupCodes: result.backupCodes,
  };
}

export async function changePasswordAction(_: ActionResult, data: FormData): Promise<ActionResult> {
  const isAdmin = (await portal()) === "admin";
  const me = isAdmin ? await getAdmin() : await getMember();
  if (!me) return { go: "/sign-in" };
  const next = password.safeParse(data.get("password"));
  if (!next.success) return { error: "error.newPassword" };
  const result = await changeOwnPassword(me, "roles" in me ? me.roles[0].business_id : null, text(data, "current"), next.data);
  return "error" in result ? result : { done: true };
}

// Forgotten password of owners and staff. Only in the Business portal: an Admin gets a new password from another Admin.
const atWork = async () => ((await portal()) === "business" ? getMember() : null);
export const askPasswordEmailAction = async (_: ActionResult, data: FormData) => run(await atWork(), passwordEmail, data, askPasswordEmail);
export async function confirmPasswordEmailAction(_: ActionResult, data: FormData): Promise<ActionResult> {
  const me = await atWork();
  return run(me, emailCode, data, (id, d) => confirmPasswordEmail(id, me!.roles[0].business_id, d));
}
export async function removePasswordEmailAction(_: ActionResult, data: FormData): Promise<ActionResult> {
  const me = await atWork();
  return run(me, z.object({}), data, (id) => removePasswordEmail(id, me!.roles[0].business_id));
}
export async function forgotPasswordAction(_: ActionResult, data: FormData): Promise<ActionResult> {
  if ((await portal()) !== "business") return { error: "error.notAllowed" };
  return run({ id: "" }, forgotName, data, (_me, d) => askStaffCode(d));
}
export async function resetPasswordAction(_: ActionResult, data: FormData): Promise<ActionResult> {
  if ((await portal()) !== "business") return { error: "error.notAllowed" };
  return run({ id: "" }, resetByName, data, (_me, d) => resetStaffPassword(d));
}

const FIELD_ERRORS: Record<string, TextKey> = {
  name: "error.name", name_en: "error.tooLong", username: "error.username", password: "error.newPassword", own: "error.password", branches: "error.branches", price: "error.price", old_price: "error.oldPrice", highlight: "error.tooLong", highlight_en: "error.tooLong", weekdays: "error.choose", labels: "error.labels",
  description_bs: "error.tooLong", description_en: "error.tooLong", address: "error.address", street: "error.address", pin: "error.pin", zones: "error.zones", shop: "geo.unpinned", rings: "geo.invalid", label: "error.tooLong", addressNote: "error.tooLong", driver: "error.name", failed: "error.reason", pickAddress: "error.noAddress", kind: "error.choose", phone: "error.phone", hours: "error.hours", day: "error.day",
  instagram: "error.social", facebook: "error.social", prep_minutes: "error.prep", food: "error.choose", small: "error.photo", large: "error.photo", types: "error.choose", city: "error.choose", description: "error.tooLong", services: "error.choose", company: "error.name", owner: "error.name",
  agreed: "setup.agreeFirst", state: "setup.stale", logo: "error.logo", email: "error.email", jib: "error.jib", vat_no: "error.vatNo", text: "error.note", radius_km: "error.numbers", late_minutes: "error.numbers", no_show_limit: "error.numbers",
  at: "book.needTime", guests: "book.badGuests", tables: "book.fitTables", seats: "error.booking", max_guests: "error.booking", from: "book.badBlock", until: "book.badBlock", note: "error.tooLong", blockNote: "error.tooLong",
  choices: "error.choices", parts: "error.parts", lines: "error.cart", table: "error.choose", number: "error.tableName", area: "error.tableName", first: "error.numbers", count: "error.numbers", minutes: "error.numbers",
  reason: "error.choose", reason_text: "error.reason", missing: "error.missing", late_order: "error.late", late_pickup: "error.late", total: "error.cart", change: "error.changeFrom", counted: "error.counted", cashNote: "error.tooLong", photo: "error.photo", code: "login.badCode",
  session_minutes: "error.numbers", call_pause: "error.numbers", order_pause: "error.numbers", remind_minutes: "error.numbers", escalate_minutes: "error.numbers", close_minutes: "error.limits",
  many_bs: "error.tooLong", many_en: "error.tooLong", hint_bs: "error.tooLong", hint_en: "error.tooLong", person: "error.tooLong", firm: "error.tooLong", bill_address: "error.tooLong",
  prices: "error.price", free: "error.day", amount: "error.price", lineShop: "error.choose", lineText: "error.lineText", due_days: "error.dueDays", free_months: "error.freeMonths", account: "error.tooLong", bank: "error.tooLong",
  promo: "error.promo", value: "error.promoValues", most: "error.promoValues", limit: "error.promoValues", min: "error.promoMin", lastDay: "error.day", notice: "error.tooLong", notice_en: "error.tooLong", cut: "cart.newTotal",
  stars: "error.stars", comment: "error.tooLong", subject: "error.choose", problem: "error.complaint", message: "rate.tooShort", sender: "error.tooLong", reply: "error.reply", link: "error.googleLink", topic: "error.choose", caseText: "error.answer",
  nlTitle: "nl.needTitle", nlText: "nl.needText", nlTitleEn: "error.tooLong", nlTextEn: "error.tooLong", nlEnglish: "nl.needEnglish", nlShop: "error.choose",
  goal: "error.loyalty", reward: "error.reward", freeDish: "error.reward", dayLimit: "error.dayLimit", cardNo: "loy.no.number", bill: "error.tooLong", spent: "loy.no.spent", guestCode: "loy.no.code", stamps: "error.stamps", why: "error.reason", workerPhone: "error.phone", rewardCut: "cart.newTotal",
  howMany: "msg.badCount", msgTitle: "msg.needTitle", msgText: "msg.needText", msgCode: "promo.bad", balance: "error.balance", giveTo: "camp.needVenue", messageList: "error.priceList",
  adPos: "camp.needPos", start: "error.day", adDays: "camp.needDays", adPrice: "error.price", adNote: "error.tooLong", length: "camp.needDays", banTitle: "error.bannerTitle", banTitleEn: "error.bannerTitle", banText: "error.bannerText", banTextEn: "error.bannerText", banPhoto: "error.adPhoto",
  adLengths: "mk.badDays", adSlots: "mk.badSlots", adPriceList: "error.adPrices", alertRules: "mk.badAlerts", words: "mk.wordsShort", adShop: "camp.needVenue",
  who: "contact.needWho", contactDay: "contact.future", contactTime: "book.needTime", contactNext: "error.note", contactOutcome: "contact.needOutcome",
  sgName: "sg.needName", sgText: "sg.needText", sgWhy: "error.tooLong", sgOutcome: "sg.needReason", sgVersion: "error.choose", sgComment: "sg.needComment", sgPlace: "sg.needPlace", sgType: "error.choose", sgPriority: "error.choose",
};
const LISTS = ["branches", "foods", "cuisines", "allergens", "labels", "types", "services", "weekdays", "tables", "groups", "missing", "screens", "extras", "inside"];

/** The first wrong field. For a choice between two forms Zod hides it one level deeper. */
function wrongField(issue: z.core.$ZodIssue | undefined): string {
  if (issue?.code === "invalid_union") return wrongField(issue.errors.at(-1)?.[0]);
  return String(issue?.path[0]);
}

type Work<S extends z.ZodType> = (me: string, input: z.output<S>) => Promise<unknown>;

/** Checks the person and the input, does the work and turns known failures into a message. */
async function run<S extends z.ZodType>(me: { id: string } | null, schema: S, data: FormData, work: Work<S>): Promise<ActionResult> {
  if (!me) return { go: "/" };
  const input = await schema.safeParseAsync({ ...Object.fromEntries(data), ...Object.fromEntries(LISTS.map((k) => [k, data.getAll(k)])) });
  if (!input.success) return { error: FIELD_ERRORS[wrongField(input.error.issues[0])] ?? "error.notAllowed" };
  let go: unknown;
  try {
    go = await work(me.id, input.data);
  } catch (error) {
    if (error instanceof NotAllowed) return { error: "error.notAllowed" };
    if (error instanceof Refused) return { error: error.text, n: error.n };
    const code = (error as { code?: string }).code;
    if (code === "42501") return { error: "error.notAllowed" }; // refused by PostgreSQL
    if (code === "KL030") return { error: "error.oldPrice" }; // see the migration "menu_offers_and_drafts"
    if (code === "23505") return { error: "error.taken" };
    if (code === "23503") return { error: "error.inUse" };
    throw error;
  }
  if (typeof go === "string") return { go };
  refresh();
  return { done: true };
}

/** For work that can bring a new offer. Says how many favourites were told about it. */
async function runAndTell<S extends z.ZodType>(me: { id: string } | null, schema: S, data: FormData, work: (me: string, input: z.output<S>) => Promise<number>): Promise<ActionResult> {
  let told = 0;
  const result = await run(me, schema, data, async (id, d) => { told = await work(id, d); });
  return told ? { ...result, told } : result;
}

const owner = async () => { const me = await getMember(); return me?.isOwner ? me : null; };

// Accounts of a business
export const createAccountAction = async (_: ActionResult, data: FormData) => run(await owner(), newAccount, data, createAccount);
export const changeAccessAction = async (_: ActionResult, data: FormData) => run(await owner(), changedAccess, data, changeAccess);
export const buyMessagesAction = async (_: ActionResult, data: FormData) => run(await owner(), messagesBuy, data, buyMessages);
export const sendMessageAction = async (_: ActionResult, data: FormData) => run(await getMember(), messageSend, data, sendMessage);
export const setPasswordAction = async (_: ActionResult, data: FormData) => run(await owner(), newPassword, data, setPassword);
export const switchAccountAction = async (_: ActionResult, data: FormData) => run(await owner(), switchedAccount, data, switchAccount);

// Menu, details and hours of a shop, by its people or by Admin. PostgreSQL refuses people who may not change this shop.
const worker = async () => (await getMember()) ?? (await getAdmin());
const entry = z.object({ branch: z.uuid(), id: z.uuid() });
export const saveCategoryAction = async (_: ActionResult, data: FormData) => run(await worker(), category, data, saveCategory);
export const moveCategoryAction = async (_: ActionResult, data: FormData) =>
  run(await worker(), entry.extend({ step: z.enum(["-1", "1"]).transform(Number) }), data, moveCategory);
export const deleteCategoryAction = async (_: ActionResult, data: FormData) => run(await worker(), entry, data, deleteCategory);
/** The photo comes with the dish, in two sizes that the browser made. */
const withPhoto = <T extends z.output<typeof dishPhoto>>({ small, large, ...d }: T) => ({ ...d, photo: small && large ? { small, large } : undefined });
export const saveDishAction = async (_: ActionResult, data: FormData) =>
  runAndTell(await worker(), dish.and(dishPhoto), data, (me, d) => saveDish(me, withPhoto(d)));
export const setRecommendedAction = async (_: ActionResult, data: FormData) =>
  run(await worker(), entry.extend({ recommended: z.enum(["true", "false"]).transform((x) => x === "true") }), data, setRecommended);
export const deleteDishAction = async (_: ActionResult, data: FormData) =>
  run(await worker(), entry, data, deleteDish);
export const saveDailyAction = async (_: ActionResult, data: FormData) =>
  run(await worker(), dailyDish.and(dishPhoto), data, (me, d) => saveDaily(me, withPhoto(d)));
export const saveGroupAction = async (_: ActionResult, data: FormData) => run(await worker(), optionGroup, data, saveGroup);
export const deleteGroupAction = async (_: ActionResult, data: FormData) => run(await worker(), entry, data, deleteGroup);
const shopOnly = z.object({ branch: z.uuid() });
export const startDraftAction = async (_: ActionResult, data: FormData) => run(await worker(), shopOnly, data, startDraft);
export const restoreMenuAction = async (_: ActionResult, data: FormData) => run(await worker(), shopOnly, data, restoreMenu);
export const discardDraftAction = async (_: ActionResult, data: FormData) => run(await worker(), shopOnly, data, discardDraft);
export const publishDraftAction = async (_: ActionResult, data: FormData) => runAndTell(await worker(), shopOnly, data, publishDraft);
export const setAvailableAction = async (_: ActionResult, data: FormData) =>
  run(await worker(), z.object({ id: z.uuid(), available: z.enum(["true", "false"]).transform((x) => x === "true") }), data, setAvailable);
export const saveDetailsAction = async (_: ActionResult, data: FormData) => run(await worker(), shopDetails, data, saveDetails);
export const saveKindsAction = async (_: ActionResult, data: FormData) => run(await worker(), shopKinds, data, saveKinds);
export const switchLanguageAction = async (_: ActionResult, data: FormData) => run(await worker(), languageSwitch, data, switchLanguage);
export const saveTranslationsAction = async (_: ActionResult, data: FormData) => run(await worker(), translationForm, data, saveTranslations);
/** Also says how many names were filled in, and how many are still missing. */
export async function translateByListAction(_: ActionResult, data: FormData): Promise<ActionResult & { added?: number; left?: number }> {
  let count = {};
  const result = await run(await worker(), languageOnly, data, async (me, x) => { count = await translateByList(me, x); });
  return { ...result, ...count };
}
export const saveHoursAction = async (_: ActionResult, data: FormData) => run(await worker(), openingHours, data, saveHours);
export const addClosedDayAction = async (_: ActionResult, data: FormData) => run(await worker(), closedDay, data, addClosedDay);
export const removeClosedDayAction = async (_: ActionResult, data: FormData) =>
  run(await worker(), z.object({ branch: z.uuid(), day: z.iso.date() }), data, removeClosedDay);

export const savePhotoAction = async (_: ActionResult, data: FormData) => run(await worker(), newPhoto, data, savePhoto);
export const deletePhotoAction = async (_: ActionResult, data: FormData) => run(await worker(), photoPlace, data, deletePhoto);

export const askServicesAction = async (_: ActionResult, data: FormData) => run(await getMember(), servicesRequest, data, askServices);

// Everybody: a new shop applies
export async function applyAction(_: ActionResult, data: FormData): Promise<ActionResult> {
  if (!(await mayApply())) return { error: "error.tooMany" };
  return run({ id: "" }, application, data, async (_me, a) => { await sendApplication(a); return "/register/sent"; });
}

// Reservations: guests without an account
export async function reserveAction(_: ActionResult, data: FormData): Promise<ActionResult & { status?: string; at?: number }> {
  if (!(await allowed(`reserve:${await visitorAddress()}`, 20)) || !(await allowed("reserve", 300))) return { error: "error.tooMany" };
  let saved = {};
  const result = await run({ id: "" }, guestBooking, data, async (_me, d) => { saved = await reserve(d); });
  return { ...result, ...saved };
}
export const cancelMyBookingAction = async (_: ActionResult, data: FormData) => run({ id: "" }, z.object({ id: z.uuid() }), data, (_me, d) => cancelMine(d));

// Reservations: the shop. Waiters work with the list, only the owner or manager changes rules, tables and blocks.
export const addBookingAction = async (_: ActionResult, data: FormData) => run(await worker(), staffBooking, data, addByStaff);
export const chooseTablesAction = async (_: ActionResult, data: FormData) => run(await worker(), chosenTables, data, chooseTables);
export const refuseBookingAction = async (_: ActionResult, data: FormData) => run(await worker(), refusal, data, refuseBooking);
export const visitAction = async (_: ActionResult, data: FormData) => run(await worker(), visit, data, visitStep);
export const approvalAction = async (_: ActionResult, data: FormData) => run(await worker(), approval, data, saveApproval);
export const bookingRulesAction = async (_: ActionResult, data: FormData) => run(await worker(), bookingRules, data, saveBookingRules);
export const blockTimeAction = async (_: ActionResult, data: FormData) => run(await worker(), blockedTime, data, blockTime);
export const freeTimeAction = async (_: ActionResult, data: FormData) => run(await worker(), bookingRef, data, freeTime);
export const pauseServiceAction = async (_: ActionResult, data: FormData) => run(await worker(), pause, data, pauseService);
export const blockPhoneAction = async (_: ActionResult, data: FormData) => run(await worker(), phoneBlock, data, blockPhone);
export const reportPhoneAction = async (_: ActionResult, data: FormData) => run(await worker(), bookingRef, data, reportPhone);
export const unblockPhoneAction = async (_: ActionResult, data: FormData) => run(await worker(), bookingRef, data, unblockPhone);

// Orders from a table: guests without an account. Many guests share the internet address of the shop, so the limit per address is high;
// the pause per table is checked with the order itself.
type Sent = ActionResult & { wait?: number };
const guestLimit = async () => (await allowed(`table:${await visitorAddress()}`, 150)) && (await allowed("table", 2000));
export async function orderFromTableAction(_: ActionResult, data: FormData): Promise<Sent> {
  if (!(await guestLimit())) return { error: "error.tooMany" };
  let more = {};
  const result = await run({ id: "" }, guestOrder, data, async (_me, d) => { more = await orderFromTable(d, (await getReadyCustomer()) ?? undefined); });
  return { ...result, ...more };
}
export async function callFromTableAction(_: ActionResult, data: FormData): Promise<Sent> {
  if (!(await guestLimit())) return { error: "error.tooMany" };
  let more = {};
  const result = await run({ id: "" }, guestCall, data, async (_me, d) => { more = await callFromTable(d); });
  return { ...result, ...more };
}

// Customers with an account. Only on the guest website: Business and Admin have their own sign-in.
type Code = ActionResult & { code?: string; /** This account has a password, so there is no code. */ password?: boolean };
export async function askCodeAction(_: ActionResult, data: FormData): Promise<Code> {
  if ((await portal()) !== "web") return { error: "error.notAllowed" };
  let more = {};
  const result = await run({ id: "" }, askCode, data, async (_me, d) => { more = { code: await askForCode(d.email) }; });
  if (result.error === "login.usePassword") return { password: true };
  return { ...result, ...more };
}
type SignedIn = ActionResult & { person?: { id: string; name: string; ready: boolean } };
export async function checkCodeAction(_: ActionResult, data: FormData): Promise<SignedIn> {
  if ((await portal()) !== "web") return { error: "error.notAllowed" };
  let more = {};
  const result = await run({ id: "" }, checkCode, data, async (_me, d) => { more = { person: await signInWithCode(d) }; });
  return { ...result, ...more };
}
export async function passwordSignInAction(_: ActionResult, data: FormData): Promise<SignedIn> {
  if ((await portal()) !== "web") return { error: "error.notAllowed" };
  let more = {};
  const result = await run({ id: "" }, signInPassword, data, async (_me, d) => { more = { person: await signInWithPassword(d) }; });
  return { ...result, ...more };
}
export async function forgotMyPasswordAction(_: ActionResult, data: FormData): Promise<ActionResult> {
  if ((await portal()) !== "web") return { error: "error.notAllowed" };
  return run({ id: "" }, askCode, data, (_me, d) => askCustomerCode(d.email));
}
export async function resetMyPasswordAction(_: ActionResult, data: FormData): Promise<SignedIn> {
  if ((await portal()) !== "web") return { error: "error.notAllowed" };
  let more = {};
  const result = await run({ id: "" }, resetByEmail, data, async (_me, d) => { more = { person: await resetCustomerPassword(d) }; });
  return { ...result, ...more };
}
/** The browser then goes to `url`, the sign-in page of Google. */
export async function startGoogleAction(_: ActionResult, data: FormData): Promise<ActionResult & { url?: string }> {
  if ((await portal()) !== "web") return { error: "error.notAllowed" };
  let more = {};
  const result = await run({ id: "" }, googleStart, data, async (_me, d) => { more = { url: await startGoogle(d.back) }; });
  return { ...result, ...more };
}
const customer = getReadyCustomer;
const guestLang = async () => { const x = (await cookies()).get(LANG_COOKIE)?.value; return isLang(x) ? x : "bs"; };
export async function firstDetailsAction(_: ActionResult, data: FormData): Promise<ActionResult> {
  const me = await getCustomer();
  return run(me, firstDetails, data, async (id, { password: chosen, news, ...d }) => {
    await saveFirstDetails(id, d);
    if (news && !me!.ready) await saveMyNews(id, true, await guestLang());
    if (chosen && !me!.ready && !(await usesGoogle(me!.email))) await saveMyPassword(me!, { current: "", password: chosen });
  });
}
export async function saveMyPasswordAction(_: ActionResult, data: FormData): Promise<ActionResult> {
  const me = await customer();
  return run(me, myPassword, data, (_id, d) => saveMyPassword(me!, d));
}
export const saveMyDetailsAction = async (_: ActionResult, data: FormData) => run(await customer(), details, data, saveMyDetails);
export const saveMyPhotoAction = async (_: ActionResult, data: FormData) => run(await customer(), myPhoto, data, saveMyPhoto);
export const saveMyOffersAction = async (_: ActionResult, data: FormData) => run(await customer(), myOffers, data, saveMyOffers);
export const saveMyNewsAction = async (_: ActionResult, data: FormData) => run(await customer(), myNews, data, async (me, d) => saveMyNews(me, d.on, await guestLang()));
export const muteShopAction = async (_: ActionResult, data: FormData) => run(await customer(), messageMute, data, muteShop);
export const heartAction = async (_: ActionResult, data: FormData) => run(await customer(), heart, data, setHeart);
export const saveAddressAction = async (_: ActionResult, data: FormData) => run(await customer(), address, data, saveAddress);
export const chooseAddressAction = async (_: ActionResult, data: FormData) => run(await customer(), addressRef, data, chooseAddress);
export const deleteAddressAction = async (_: ActionResult, data: FormData) => run(await customer(), addressRef, data, deleteAddress);
export async function signOutCustomerAction(): Promise<ActionResult> {
  await signOut();
  return { go: "/?out=1" };
}
/** The window under the bell. Without refresh(), so the page below stays as it is. */
export async function latestNewsAction(lang: unknown, shop: unknown): Promise<LatestNews | null> {
  return readLatest((await headers()).get("host"), isLang(lang) ? lang : "bs", typeof shop === "string" ? shop.slice(0, 80) : "");
}
/** Without refresh(), so the marks "new" stay until the page is left. */
export async function markMySeenAction(): Promise<void> {
  const me = await customer();
  if (me) await markMySeen(me.id);
}
export async function orderOnlineAction(_: ActionResult, data: FormData): Promise<ActionResult & { order?: string }> {
  const me = await customer();
  let more = {};
  const result = await run(me, onlineOrder, data, async (_me, d) => { more = { order: await orderOnline(me!, d) }; });
  return { ...result, ...more };
}
export const cancelMyOrderAction = async (_: ActionResult, data: FormData) => run(await customer(), myOrder, data, cancelMyOrder);
export async function sameAgainAction(_: ActionResult, data: FormData): Promise<ActionResult & { cart?: { slug: string; shop: string; lines: Line[]; dropped: boolean } }> {
  let more = {};
  const result = await run(await customer(), myOrder, data, async (me, d) => { more = { cart: await sameAgain(me, d.id) }; });
  return { ...result, ...more };
}
export const leaveTableAction = async (_: ActionResult, data: FormData) => run({ id: "" }, z.object({}), data, endVisit);

// Orders: the staff. Rules and tables only by the owner or manager.
export const acceptOrderAction = async (_: ActionResult, data: FormData) => run(await worker(), orderAccept, data, acceptOrder);
export const stepOrderAction = async (_: ActionResult, data: FormData) => run(await worker(), orderStep, data, stepOrder);
export const moreTimeAction = async (_: ActionResult, data: FormData) => run(await worker(), orderRef, data, moreTime);
export const rejectOrderAction = async (_: ActionResult, data: FormData) => run(await worker(), orderReject, data, rejectOrder);
export const fixOrderAction = async (_: ActionResult, data: FormData) => run(await worker(), orderFix, data, fixOrder);
export const fixOutcomeAction = async (_: ActionResult, data: FormData) => run(await worker(), outcomeFix, data, fixOutcome);
export const failOrderAction = async (_: ActionResult, data: FormData) => run(await worker(), orderFail, data, failOrder);
export const driverAction = async (_: ActionResult, data: FormData) => run(await worker(), driverName, data, assignDriver);
export const failDeliveryAction = async (_: ActionResult, data: FormData) => run(await worker(), failedDelivery, data, failDelivery);
export const retryDeliveryAction = async (_: ActionResult, data: FormData) => run(await worker(), orderRef, data, retryDelivery);
export const publishMapAction = async (_: ActionResult, data: FormData) => runAndTell(await worker(), zoneMap, data, publishMap);
export const zonePricesAction = async (_: ActionResult, data: FormData) => runAndTell(await worker(), zonePrices, data, saveZonePrices);
export const zoneSwitchAction = async (_: ActionResult, data: FormData) => runAndTell(await worker(), zoneSwitch, data, switchZone);
export const collectCashAction = async (_: ActionResult, data: FormData) => run(await worker(), orderRef, data, collectCash);
export const uncollectCashAction = async (_: ActionResult, data: FormData) => run(await worker(), unpaid, data, uncollectCash);
export const timedAction = async (_: ActionResult, data: FormData) => run(await worker(), timedSwitch, data, saveTimed);
export const closeCashDayAction = async (_: ActionResult, data: FormData) => run(await worker(), cashClose, data, closeCashDay);
export const openCashDayAction = async (_: ActionResult, data: FormData) => run(await worker(), cashDay, data, openCashDay);
export const orderNoteAction = async (_: ActionResult, data: FormData) => run(await worker(), orderNote, data, addOrderNote);
export async function staffOrderAction(_: ActionResult, data: FormData): Promise<ActionResult & { number?: number }> {
  let more = {};
  const result = await run(await worker(), staffOrder, data, async (me, d) => { more = { number: await orderByStaff(me, d) }; });
  return { ...result, ...more };
}
export const acceptingAction = async (_: ActionResult, data: FormData) => run(await worker(), accepting, data, setAccepting);
export const workflowAction = async (_: ActionResult, data: FormData) => run(await worker(), workflow, data, setWorkflow);
export const screensAction = async (_: ActionResult, data: FormData) => run(await worker(), screens, data, saveScreens);
export const soundAction = async (_: ActionResult, data: FormData) => run(await worker(), sound, data, saveSound);
export const lateAction = async (_: ActionResult, data: FormData) => run(await worker(), lateLimit, data, saveLate);
export const qrRulesAction = async (_: ActionResult, data: FormData) => run(await worker(), qrRules, data, saveQrRules);
export const addTablesAction = async (_: ActionResult, data: FormData) => run(await worker(), newTables, data, addTables);
export const changeTableAction = async (_: ActionResult, data: FormData) => run(await worker(), changedTable, data, changeTable);
export const deleteTableAction = async (_: ActionResult, data: FormData) => run(await worker(), tableRef, data, deleteTable);
export const newCodeAction = async (_: ActionResult, data: FormData) => run(await worker(), tableRef, data, newCode);

/** Without refresh(), so the marks "new" stay until the page is left. */
export async function markShopSeenAction(branch: unknown): Promise<void> {
  const me = await worker(), id = z.uuid().safeParse(branch);
  if (me && id.success) await markShopSeen(me.id, id.data);
}

// Promo codes and the message of a shop
export const promoCodeAction = async (_: ActionResult, data: FormData) => run(await worker(), promoCode, data, saveCode);
export const codePlaceAction = async (_: ActionResult, data: FormData) => run(await worker(), codePlace, data, saveCodePlace);
export const deleteCodeAction = async (_: ActionResult, data: FormData) => run(await worker(), codeRef, data, deleteCode);
export const noticeAction = async (_: ActionResult, data: FormData) => run(await worker(), shopNotice, data, saveNotice);
/** What a typed code gives. Limited, so nobody can try out codes that a shop sends only to some guests. Many guests share the internet address of a shop. */
export async function checkPromoAction(slug: string, code: string): Promise<{ deal?: Deal; error?: TextKey }> {
  const input = codeCheck.safeParse({ slug, code });
  if (!input.success) return { error: "promo.bad" };
  if (!(await allowed(`promo:${await visitorAddress()}`, 100)) || !(await allowed("promo", 2000))) return { error: "error.tooMany" };
  const me = await customer();
  try {
    return { deal: await checkPromo(input.data, { ...(me ? { customer: me.id, phoneKey: me.phoneKey } : {}), ...(await tableDevice()) }) };
  } catch (error) {
    if (error instanceof Refused) return { error: error.text };
    throw error;
  }
}

// Reviews, complaints, reports to Klopa and private messages
export async function reviewAction(_: ActionResult, data: FormData) { const me = await customer(); return run(me, newReview, data, (_me, d) => writeReview(me!, d)); }
export const complaintAction = async (_: ActionResult, data: FormData) => run(await customer(), newComplaint, data, sendComplaint);
export const sendCaseAction = async (_: ActionResult, data: FormData) => run(await customer(), customerCase, data, sendCase);
/** Only people of the shop. Admin looks at complaints, but does not answer them. */
export const stepComplaintAction = async (_: ActionResult, data: FormData) => run(await getMember(), caseStep, data, stepComplaint);
export const sendShopCaseAction = async (_: ActionResult, data: FormData) => run(await getMember(), shopCase, data, sendShopCase);
/** Everybody may write, also without an account. Many guests share the internet address of a shop. */
export async function feedbackAction(_: ActionResult, data: FormData): Promise<ActionResult> {
  if (!(await allowed(`feedback:${await visitorAddress()}`, 10)) || !(await allowed("feedback", 200))) return { error: "error.tooMany" };
  return run({ id: "" }, newFeedback, data, (_me, d) => sendFeedback(d));
}
// Places on the home page
export const askAdAction = async (_: ActionResult, data: FormData) => run(await owner(), ads.adAsk, data, askAd);
export const approveAdAction = async (_: ActionResult, data: FormData) => run(await getAdmin(), ads.adRef, data, approveAd);
export const rejectAdAction = async (_: ActionResult, data: FormData) => run(await getAdmin(), ads.adReject, data, rejectAd);
export const saveCampaignAction = async (_: ActionResult, data: FormData) => run(await getAdmin(), ads.adSave, data, saveCampaign);
export const moveAdAction = async (_: ActionResult, data: FormData) => run(await getAdmin(), ads.adMove, data, moveAd);
export const pauseAdAction = async (_: ActionResult, data: FormData) => run(await getAdmin(), ads.adPause, data, pauseAd);
export const stopAdAction = async (_: ActionResult, data: FormData) => run(await getAdmin(), ads.adRef, data, stopAd);
export const saveAdPricesAction = async (_: ActionResult, data: FormData) => run(await getAdmin(), ads.adPrices, data, saveAdPrices);
export const saveAutoAction = async (_: ActionResult, data: FormData) => run(await getAdmin(), ads.autoSwitch, data, saveAuto);
export const saveAlertRulesAction = async (_: ActionResult, data: FormData) => run(await getAdmin(), ads.alertRules, data, saveAlertRules);
export const saveGuestTownAction = async (_: ActionResult, data: FormData) => run(await getAdmin(), ads.guestTown, data, saveGuestTown);
export const moveRowAction = async (_: ActionResult, data: FormData) => run(await getAdmin(), ads.rowMove, data, moveRowOf);
export const sameRowsAction = async (_: ActionResult, data: FormData) => run(await getAdmin(), ads.townRef, data, sameRows);
export const saveOwnBannerAction = async (_: ActionResult, data: FormData) => run(await getAdmin(), ads.ownBanner, data, saveOwnBanner);
export const switchOwnBannerAction = async (_: ActionResult, data: FormData) => run(await getAdmin(), ads.bannerSwitch, data, switchOwnBanner);
export const deleteOwnBannerAction = async (_: ActionResult, data: FormData) => run(await getAdmin(), ads.adRef, data, deleteOwnBanner);
export const answerAttemptAction = async (_: ActionResult, data: FormData) => run(await getAdmin(), ads.attemptAnswer, data, answerAttempt);
export const allowAdsAction = async (_: ActionResult, data: FormData) => run(await getAdmin(), ads.adsAllow, data, allowAds);
export const saveWordsAction = async (_: ActionResult, data: FormData) => run(await getAdmin(), ads.guardWords, data, saveWords);
/** Counts places that a visitor saw or opened. Without an answer, like the visits below. */
export async function countSeenAction(data: FormData): Promise<void> {
  const seen = ads.adSeen.safeParse(Object.fromEntries(data));
  if (seen.success && (await allowed(`ads:${await visitorAddress()}`, 120)) && (await allowed("ads", 6000))) await countSeen(seen.data);
}
/** Without an answer: a visit that is not counted is no problem for the guest. */
export async function countVisitAction(data: FormData): Promise<void> {
  const visit = shopVisit.safeParse(Object.fromEntries(data));
  if (visit.success && (await allowed(`visit:${await visitorAddress()}`, 60)) && (await allowed("visit", 3000))) await countVisit(visit.data);
}
export const replyAction = async (_: ActionResult, data: FormData) => run(await worker(), reviewReply, data, replyToReview);
export const googleSetupAction = async (_: ActionResult, data: FormData) => run(await worker(), googleSetup, data, saveGoogle);

// Loyalty cards
/** With the name of the guest, or the number of the new card, for the message. */
export async function handStampAction(_: ActionResult, data: FormData): Promise<ActionResult> {
  const me = await worker();
  if (me && !(await allowed(`stamp:${me.id}`, 120))) return { error: "error.tooMany" }; // nobody can try out the codes of guests
  let n = "";
  return { ...(await run(me, handStamp, data, async (id, d) => { n = await giveByHand(id, d); })), n };
}
export async function newCardAction(_: ActionResult, data: FormData): Promise<ActionResult & { id?: string }> {
  let made = {};
  const result = await run(await worker(), newCard, data, async (me, d) => { const c = await addCard(me, d); made = { id: c.id, n: c.no }; });
  return { ...result, ...made };
}
export const fixStampsAction = async (_: ActionResult, data: FormData) => run(await worker(), cardFix, data, fixStamps);
export async function setCardAction(_: ActionResult, data: FormData): Promise<ActionResult> {
  let n = "";
  return { ...(await run(await worker(), cardSet, data, async (me, d) => { n = await setCard(me, d); })), n };
}
export const undoLineAction = async (_: ActionResult, data: FormData) => run(await worker(), lineUndo, data, undoLine);
export const checkAlertAction = async (_: ActionResult, data: FormData) => run(await worker(), alertCheck, data, checkAlert);
export const workerPhoneAction = async (_: ActionResult, data: FormData) => run(await worker(), workerPhone, data, saveWorkerPhone);
export const loyaltyRulesAction = async (_: ActionResult, data: FormData) => run(await worker(), loyaltyRules, data, (me, d) => saveLoyaltyRules(me, d, (r) => rulesLine("bs", r)));
/** My card with the code of this minute, for the window that the waiter looks at. */
export async function showCardAction(id: string): Promise<{ no?: string; code?: string; left?: number; picture?: string; error?: TextKey }> {
  const me = await getReadyCustomer(), card = myCardRef.safeParse({ id });
  if (!me || !card.success) return { error: "error.notAllowed" };
  if (!(await allowed(`card:${me.id}`, 60))) return { error: "error.tooMany" };
  return (await showCard(me.id, card.data.id)) ?? { error: "error.notAllowed" };
}

// Change suggestions. Everybody writes them while the switch is on, only Admin reads them.
export const suggestAction = async (_: ActionResult, data: FormData) => run({ id: "" }, newSuggestion, data, (_me, d) => sendSuggestion(d));
export const addSuggestionAction = async (_: ActionResult, data: FormData) => run(await getAdmin(), handSuggestion, data, addSuggestion);
export const changeSuggestionAction = async (_: ActionResult, data: FormData) => run(await getAdmin(), changedSuggestion, data, changeSuggestion);
export const commentSuggestionAction = async (_: ActionResult, data: FormData) => run(await getAdmin(), suggestionComment, data, commentSuggestion);
/** When the window with the comments is closed. The page draws itself again after it. */
export async function markSuggestionSeenAction(comment: unknown): Promise<void> {
  const me = await getAdmin(), id = z.uuid().safeParse(comment);
  if (me && id.success) await markSuggestionSeen(me.id, id.data);
}
export const deleteSuggestionAction = async (_: ActionResult, data: FormData) => run(await getAdmin(), suggestionRef, data, deleteSuggestion);

// Klopa
export const stepCaseAction = async (_: ActionResult, data: FormData) => run(await getAdmin(), caseStep, data, stepCase);
export const decideCustomerAction = async (_: ActionResult, data: FormData) => run(await getAdmin(), customerBlock, data, decideCustomer);
export const rejectApplicationAction = async (_: ActionResult, data: FormData) => run(await getAdmin(), applicationRefusal, data, rejectApplication);
export const deleteApplicationAction = async (_: ActionResult, data: FormData) => run(await getAdmin(), z.object({ id: z.uuid() }), data, deleteApplication);
export const createShopAction = async (_: ActionResult, data: FormData) => run(await getAdmin(), newShop, data, async (me, s) => `/shop/${await createShop(me, s)}`);
export const setStatusAction = async (_: ActionResult, data: FormData) => run(await getAdmin(), shopStatus, data, setStatus);
export const setOwnerPasswordAction = async (_: ActionResult, data: FormData) => run(await getAdmin(), newPassword, data, setPassword);
export const switchShopAccountAction = async (_: ActionResult, data: FormData) => run(await getAdmin(), switchedAccount, data, switchAccount);
export const createAdminAction = async (_: ActionResult, data: FormData) => run(await getAdmin(), newAdmin, data, createAdmin);
export const setAdminPasswordAction = async (_: ActionResult, data: FormData) => run(await getAdmin(), adminPassword, data, setAdminPassword);
export const switchAdminAction = async (_: ActionResult, data: FormData) => run(await getAdmin(), switchedAdmin, data, switchAdmin);
export const publishServicesAction = async (_: ActionResult, data: FormData) => run(await getAdmin(), servicesPublished, data, publishServices);
export const closeRequestAction = async (_: ActionResult, data: FormData) => run(await getAdmin(), requestRefusal, data, closeRequest);
export const saveCompanyAction = async (_: ActionResult, data: FormData) => run(await getAdmin(), companyData, data, saveCompany);
export const addNoteAction = async (_: ActionResult, data: FormData) => run(await getAdmin(), note, data, addNote);
export const deleteNoteAction = async (_: ActionResult, data: FormData) => run(await getAdmin(), entry, data, deleteNote);
export const addContactAction = async (_: ActionResult, data: FormData) => run(await getAdmin(), contactNew, data, addContact);
export const takeContactAction = async (_: ActionResult, data: FormData) => run(await getAdmin(), contactTake, data, takeContact);
export const stepContactAction = async (_: ActionResult, data: FormData) => run(await getAdmin(), contactStep, data, stepContact);
export const setReminderAction = async (_: ActionResult, data: FormData) => run(await getAdmin(), reminder, data, setReminder);
export const finishReminderAction = async (_: ActionResult, data: FormData) => run(await getAdmin(), shopOnly, data, finishReminder);
export const saveEntryAction = async (_: ActionResult, data: FormData) => run(await getAdmin(), listItem, data, saveEntry);
export const switchEntryAction = async (_: ActionResult, data: FormData) => run(await getAdmin(), listSwitch, data, switchEntry);
export const moveEntryAction = async (_: ActionResult, data: FormData) => run(await getAdmin(), listMove, data, moveEntry);
export const deleteEntryAction = async (_: ActionResult, data: FormData) => run(await getAdmin(), listEntry, data, deleteEntry);
export const switchFilterAction = async (_: ActionResult, data: FormData) => run(await getAdmin(), filterSwitch, data, switchFilter);
export const saveRulesAction = async (_: ActionResult, data: FormData) => run(await getAdmin(), platformRules, data, saveRules);
export const switchSettingAction = async (_: ActionResult, data: FormData) => run(await getAdmin(), platformSwitch, data, switchSetting);
/** Without refresh(), so the marks "new" stay until the page is left. */
export async function markSeenAction(): Promise<void> {
  const me = await getAdmin();
  if (me) await markSeen(me.id);
}

// Packages, free months and invoices. The owner only asks, everything else is done by Admin.
export const askPlanAction = async (_: ActionResult, data: FormData) => run(await owner(), planAsk, data, askPlan);
export const answerPlanAction = async (_: ActionResult, data: FormData) => run(await getAdmin(), planAnswer, data, answerPlan);
export const savePlanAction = async (_: ActionResult, data: FormData) => run(await getAdmin(), planChange, data, savePlan);
export const saveFreeAction = async (_: ActionResult, data: FormData) => run(await getAdmin(), freePeriod, data, saveFree);
export const savePricesAction = async (_: ActionResult, data: FormData) => run(await getAdmin(), agreedPrices, data, savePrices);
export const switchFunctionAction = async (_: ActionResult, data: FormData) => run(await getAdmin(), functionSwitch, data, switchFunction);
export const savePriceListAction = async (_: ActionResult, data: FormData) => run(await getAdmin(), priceList, data, savePriceList);
export const hideMessageAction = async (_: ActionResult, data: FormData) => run(await getAdmin(), messageHide, data, hideMessage);
export const messageBalanceAction = async (_: ActionResult, data: FormData) => run(await getAdmin(), messageBalance, data, setBalance);
export const messagePricesAction = async (_: ActionResult, data: FormData) => run(await getAdmin(), messagePrices, data, saveMessagePrices);
export const saveKlopaAction = async (_: ActionResult, data: FormData) => run(await getAdmin(), klopaCompany, data, saveKlopa);
export const switchVatAction = async (_: ActionResult, data: FormData) => run(await getAdmin(), vatSwitch, data, switchVat);
export const prepareInvoicesAction = async (_: ActionResult, data: FormData) => run(await getAdmin(), invoiceMonth, data, prepareInvoices);
export const sendInvoicesAction = async (_: ActionResult, data: FormData) => run(await getAdmin(), invoiceMonth, data, sendInvoices);
// The newsletter of Klopa
export const saveNewsletterAction = async (_: ActionResult, data: FormData) => run(await getAdmin(), newsletter, data, saveNewsletter);
export const deleteNewsletterAction = async (_: ActionResult, data: FormData) => run(await getAdmin(), newsletterRef, data, deleteNewsletter);
export const testNewsletterAction = async (_: ActionResult, data: FormData) => run(await getAdmin(), newsletterRef, data, testNewsletter);
export const startNewsletterAction = async (_: ActionResult, data: FormData) => run(await getAdmin(), newsletterRef, data, startNewsletter);
export async function continueNewsletterAction(_: ActionResult, data: FormData): Promise<ActionResult & { step?: Step }> {
  let step: Step | undefined;
  const result = await run(await getAdmin(), newsletterRef, data, async (me, d) => { step = await continueNewsletter(me, d); });
  return { ...result, step };
}
/** Everybody with the link from the email. No sign-in, so stopping is always easy. */
export async function stopNewsAction(_: ActionResult, data: FormData): Promise<ActionResult> {
  if (!(await allowed(`news-stop:${await visitorAddress()}`, 300))) return { error: "error.tooMany" };
  const input = newsKey.safeParse(Object.fromEntries(data));
  if (!input.success) return { error: "nl.badLink" };
  await stopNews(input.data.key); // without refresh(), so the page keeps its answer
  return { done: true };
}

export const sendInvoiceAction = async (_: ActionResult, data: FormData) => run(await getAdmin(), invoiceRef, data, sendInvoice);
export const addInvoiceLineAction = async (_: ActionResult, data: FormData) => run(await getAdmin(), invoiceLine, data, addInvoiceLine);
export const removeInvoiceLineAction = async (_: ActionResult, data: FormData) => run(await getAdmin(), invoiceLineOff, data, removeInvoiceLine);
export const deleteInvoiceAction = async (_: ActionResult, data: FormData) => run(await getAdmin(), invoiceRef, data, deleteInvoice);
export const renameCompanyAction = async (_: ActionResult, data: FormData) => run(await getAdmin(), companyName, data, renameCompany);
export const renameOwnerAction = async (_: ActionResult, data: FormData) => run(await getAdmin(), ownerName, data, renameOwner);
export const saveCompanyBillingAction = async (_: ActionResult, data: FormData) => run(await getAdmin(), companyBilling, data, saveCompanyBilling);
export const setInvoicePaidAction = async (_: ActionResult, data: FormData) => run(await getAdmin(), invoicePaid, data, setInvoicePaid);
