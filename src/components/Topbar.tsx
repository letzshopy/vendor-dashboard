"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  Bell,
  Search as SearchIcon,
  Sparkles,
  Menu,
  Loader2,
  ShoppingBag,
  CreditCard,
  CheckCircle2,
  Store,
  Settings2,
} from "lucide-react";
import DashboardAccountMenu from "@/components/DashboardAccountMenu";
import { useDashboardSubscription } from "@/components/subscription/SubscriptionContext";

const FALLBACK_STORE_URL = process.env.NEXT_PUBLIC_SITE_URL || "#";
const BRAND_LOGO_URL = process.env.NEXT_PUBLIC_BRAND_LOGO_URL || "";
type TopbarProps = {
  onToggleSidebar?: () => void;
  verifiedStoreUrl?: string;
};

type SubscriptionStatus =
  | "trial"
  | "inactive"
  | "pending_payment"
  | "payment_submitted"
  | "active"
  | "suspended"
  | "expired";

type AccountSettingsResponse = {
  overview?: {
    store_url?: string;
  };
  security?: {
    login_email?: string;
  };
};

type NotificationItem = {
  id: string;
  type: "new_order" | "upi_pending";
  order_id: number;
  order_number: string;
  total: string;
  customer?: string;
  created_at?: string;
  message: string;
};

type NotificationResponse = {
  items?: unknown;
};

type SearchScope = "products" | "orders";

type SearchResult = {
  id: number | string;
  label: string;
  subLabel?: string;
  url: string;
};

function deriveStatus(raw: string | undefined): SubscriptionStatus {
  const v = (raw || "").toLowerCase().trim();
  if (v === "trial") return "trial";
  if (v === "inactive") return "inactive";
  if (v === "pending_payment") return "pending_payment";
  if (v === "payment_submitted") return "payment_submitted";
  if (v === "active") return "active";
  if (v === "suspended") return "suspended";
  if (v === "expired") return "expired";
  return "inactive";
}

function statusLabel(status: SubscriptionStatus): string {
  switch (status) {
    case "inactive":
      return "Inactive";
    case "trial":
      return "Trial";
    case "pending_payment":
      return "Pending Payment";
    case "payment_submitted":
      return "Payment Submitted";
    case "active":
      return "Active";
    case "suspended":
      return "Suspended";
    case "expired":
      return "Expired";
    default:
      return "Inactive";
  }
}

function statusDotClass(status: SubscriptionStatus): string {
  switch (status) {
    case "active":
      return "bg-emerald-400";
    case "trial":
      return "bg-sky-400";
    case "pending_payment":
    case "payment_submitted":
      return "bg-amber-400";
    case "suspended":
    case "expired":
    case "inactive":
    default:
      return "bg-rose-400";
  }
}

function statusChipClass(status: SubscriptionStatus): string {
  switch (status) {
    case "active":
      return "border-emerald-200 bg-emerald-50 text-emerald-700";
    case "trial":
      return "border-sky-200 bg-sky-50 text-sky-700";
    case "pending_payment":
    case "payment_submitted":
      return "border-amber-200 bg-amber-50 text-amber-700";
    case "suspended":
    case "expired":
    case "inactive":
    default:
      return "border-rose-200 bg-rose-50 text-rose-700";
  }
}

function mobileScopeLabel(scope: SearchScope): string {
  return scope === "orders" ? "Search orders..." : "Search products...";
}

export default function Topbar({
  onToggleSidebar,
  verifiedStoreUrl = "",
}: TopbarProps) {
  const { subscription } = useDashboardSubscription();
  const pathname = usePathname() || "/";
  const router = useRouter();
  const showMobileDashboardTopbar =
    pathname === "/dashboard";
  const [accountOpen, setAccountOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [searchScope, setSearchScope] = useState<SearchScope>("products");
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [showSearchDropdown, setShowSearchDropdown] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);

  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifLoading, setNotifLoading] = useState(false);

  const accountRef = useRef<HTMLDivElement | null>(null);
  const notifRef = useRef<HTMLDivElement | null>(null);
  const desktopSearchRef = useRef<HTMLDivElement | null>(null);
  const mobileSearchRef = useRef<HTMLDivElement | null>(null);
  const searchAbortRef = useRef<AbortController | null>(null);
  const searchTimeoutRef = useRef<number | null>(null);

  const [storeUrl, setStoreUrl] = useState(verifiedStoreUrl || FALLBACK_STORE_URL);
  const [loginEmail, setLoginEmail] = useState("");
  const [statusLoading, setStatusLoading] = useState(true);

  useEffect(() => {
    function onDocClick(e: MouseEvent) {
      const target = e.target as Node;

      if (accountRef.current && !accountRef.current.contains(target)) {
        setAccountOpen(false);
      }

      if (notifRef.current && !notifRef.current.contains(target)) {
        setNotificationsOpen(false);
      }

      const clickedInsideDesktopSearch =
        desktopSearchRef.current && desktopSearchRef.current.contains(target);

      const clickedInsideMobileSearch =
        mobileSearchRef.current && mobileSearchRef.current.contains(target);

      if (!clickedInsideDesktopSearch && !clickedInsideMobileSearch) {
        setShowSearchDropdown(false);
      }
    }

    document.addEventListener("click", onDocClick);
    return () => document.removeEventListener("click", onDocClick);
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function loadStore() {
      try {
        setStatusLoading(true);

        const accountRes = await fetch("/api/account/settings", {
          cache: "no-store",
        });

        let storeUrlValue = verifiedStoreUrl || FALLBACK_STORE_URL;
        let loginEmailValue = "";

        if (accountRes.ok) {
          const accountData =
            (await accountRes.json()) as AccountSettingsResponse;
          storeUrlValue = accountData?.overview?.store_url || verifiedStoreUrl || FALLBACK_STORE_URL;
          loginEmailValue = accountData?.security?.login_email || "";
        }

        if (!cancelled) {
          setStoreUrl(storeUrlValue);
          setLoginEmail(loginEmailValue);
        }
      } catch (e) {
        console.warn("Topbar account load failed:", e);
        if (!cancelled) {
          setStoreUrl(verifiedStoreUrl || FALLBACK_STORE_URL);
          setLoginEmail("");
        }
      } finally {
        if (!cancelled) setStatusLoading(false);
      }
    }

    loadStore();
    return () => {
      cancelled = true;
    };
  }, [verifiedStoreUrl]);

  useEffect(() => {
    let cancelled = false;

    async function loadNotifications() {
      try {
        setNotifLoading(true);
        const res = await fetch("/api/notifications", { cache: "no-store" });

        if (!res.ok) {
          if (!cancelled) {
            setNotifications([]);
            setUnreadCount(0);
          }
          return;
        }

        const json: unknown = await res.json();
        if (cancelled) return;

        const parsed =
          json && typeof json === "object" && !Array.isArray(json)
            ? (json as NotificationResponse)
            : {};

        const rawItems: NotificationItem[] = Array.isArray(parsed.items)
          ? (parsed.items as NotificationItem[])
          : [];

        setNotifications(rawItems);
        setUnreadCount(rawItems.length);
      } catch (e) {
        console.warn("Notifications could not be loaded (non-blocking):", e);
        if (!cancelled) {
          setNotifications([]);
          setUnreadCount(0);
        }
      } finally {
        if (!cancelled) setNotifLoading(false);
      }
    }

    const refreshNotifications = () => {
      void loadNotifications();
    };

    loadNotifications();
    const timer = setInterval(loadNotifications, 60_000);
    window.addEventListener(
      "letzshopy:refresh-notifications",
      refreshNotifications
    );

    return () => {
      cancelled = true;
      clearInterval(timer);
      window.removeEventListener(
        "letzshopy:refresh-notifications",
        refreshNotifications
      );
    };
  }, []);

  useEffect(() => {
    if (!search || search.trim().length < 2) {
      if (searchAbortRef.current) searchAbortRef.current.abort();
      if (searchTimeoutRef.current)
        window.clearTimeout(searchTimeoutRef.current);
      setSearchResults([]);
      setIsSearching(false);
      setShowSearchDropdown(false);
      return;
    }

    setIsSearching(true);
    setShowSearchDropdown(true);

    if (searchAbortRef.current) searchAbortRef.current.abort();
    const controller = new AbortController();
    searchAbortRef.current = controller;

    if (searchTimeoutRef.current)
      window.clearTimeout(searchTimeoutRef.current);

    const timeout = window.setTimeout(async () => {
      try {
        const params = new URLSearchParams({
          scope: searchScope,
          q: search.trim(),
        });

        const res = await fetch(`/api/search?${params.toString()}`, {
          signal: controller.signal,
        });

        if (!res.ok) throw new Error("Search failed");

        const json = await res.json();
        const items: SearchResult[] = Array.isArray(json?.items)
          ? json.items
          : [];

        setSearchResults(items);
      } catch (e) {
        if (controller.signal.aborted) return;
        console.warn("Quick search failed:", e);
        setSearchResults([]);
      } finally {
        if (!controller.signal.aborted) setIsSearching(false);
      }
    }, 300);

    searchTimeoutRef.current = timeout;

    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [search, searchScope]);

  function markAllNotificationsRead() {
    setUnreadCount(0);
  }

  function toggleNotifications() {
    setNotificationsOpen((prev) => {
      const next = !prev;
      if (next) {
        setAccountOpen(false);
        setUnreadCount(0);
      }
      return next;
    });
  }

  function goToSearch() {
    const q = search.trim();
    if (!q) return;

    let url = "/products";

    if (searchScope === "orders") {
      url = `/orders?search=${encodeURIComponent(q)}`;
    } else {
      url = `/products?search=${encodeURIComponent(q)}`;
    }

    setShowSearchDropdown(false);
    setMobileSearchOpen(false);
    window.dispatchEvent(
      new Event("letzshopy:navigation-start")
    );
    router.push(url);
  }

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    goToSearch();
  }

  const normalizedStore = storeUrl.replace(/^https?:\/\//, "");
  const subStatus = deriveStatus(subscription?.status);

  const searchDropdown = showSearchDropdown && (
    <div className="absolute left-0 right-0 top-full z-30 mt-2 overflow-hidden rounded-2xl border border-border bg-card shadow-[0_18px_50px_rgba(25,35,75,0.16)]">
      <div className="border-b border-slate-100 px-3 py-2 text-[11px] font-medium uppercase tracking-wide text-slate-500">
        {searchScope === "orders" ? "Orders" : "Products"}{" "}
        matching “{search.trim()}”
      </div>

      {searchResults.length > 0 ? (
        <ul className="max-h-72 overflow-y-auto text-sm">
          {searchResults.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  setShowSearchDropdown(false);
                  setMobileSearchOpen(false);
                  window.dispatchEvent(
                    new Event("letzshopy:navigation-start")
                  );
                  router.push(item.url);
                }}
                className="flex w-full flex-col items-start gap-0.5 px-3 py-3 text-left hover:bg-muted"
              >
                <span className="text-[13px] font-medium text-slate-900">
                  {item.label}
                </span>
                {item.subLabel && (
                  <span className="text-[11px] text-slate-500">
                    {item.subLabel}
                  </span>
                )}
              </button>
            </li>
          ))}
        </ul>
      ) : (
        !isSearching && (
          <div className="px-3 py-4 text-xs text-slate-500">
            No matching results.
          </div>
        )
      )}
    </div>
  );

  return (
    <header
      style={{
        paddingTop:
          "var(--ls-safe-area-top)",
      }}
      className={[
        "fixed inset-x-0 top-0 z-50 w-full bg-[#F7F9FC] md:sticky md:inset-x-auto md:z-40 md:border-b md:border-[#111B3F] md:bg-[#182451] md:shadow-[0_8px_28px_rgba(17,27,63,0.24)]",
        showMobileDashboardTopbar
          ? "block"
          : "hidden",
        "md:block",
      ].join(" ")}
    >
      <div className="w-full">
        <div className="flex min-h-[60px] items-center justify-between gap-2 border-b border-[#CBD6E3] bg-[#DCE6F2] px-3 shadow-[0_4px_14px_rgba(23,35,60,0.06)] sm:px-4 md:min-h-[68px] md:border-0 md:bg-transparent md:px-5 md:shadow-none xl:px-6">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3 md:gap-4">
            <button
              type="button"
              onClick={onToggleSidebar}
              className="ls-focus-ring inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#C8D4E2] bg-white text-[#1F63D8] md:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>

            <div className="flex min-w-0 items-center gap-3">
              <div className="flex items-center justify-center rounded-xl bg-white px-2 py-1.5 shadow-[0_5px_16px_rgba(13,22,63,0.18)] md:px-2.5">
                <div className="relative h-7 w-[6.75rem] sm:w-[7.5rem] md:h-8 md:w-[8.5rem] lg:w-[9.25rem]">
                  {BRAND_LOGO_URL ? (
                    <Image
                      src={BRAND_LOGO_URL}
                      alt="LetzShopy"
                      fill
                      sizes="(max-width: 767px) 112px, 192px"
                      className="object-contain"
                      priority
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-base font-semibold text-[#1b2a8f]">
                      LetzShopy
                    </div>
                  )}
                </div>
              </div>

              <div className="hidden min-w-0 lg:flex lg:flex-col">
                <div className="flex items-center gap-2">
                  <span className="truncate text-sm font-extrabold text-white">
                    Vendor Dashboard
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#18A6C9] px-2 py-0.5 text-[10px] font-extrabold text-white">
                    <Sparkles className="h-3 w-3 text-accent" />
                    Live
                  </span>
                </div>

                <div className="mt-0.5 flex items-center gap-2 text-[11px] text-indigo-100/75">
                  <span className="truncate">
                    Store:{" "}
                    <span className="font-semibold text-white">
                      {normalizedStore || "yourstore.letzshopy.in"}
                    </span>
                  </span>

                  {loginEmail && (
                    <span className="truncate">
                      Login:{" "}
                      <span className="font-semibold text-white">
                        {loginEmail}
                      </span>
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div
            className="relative hidden max-w-xl flex-1 items-center px-2 md:flex"
            ref={desktopSearchRef}
          >
            <form
              onSubmit={handleSearchSubmit}
              className={`flex w-full items-center rounded-xl border border-white/15 bg-white/95 px-2 py-1 text-xs text-muted-foreground shadow-[0_8px_22px_rgba(13,22,63,0.14)] focus-within:border-white focus-within:ring-2 focus-within:ring-white/20`}
            >
              <select
                value={searchScope}
                onChange={(e) => setSearchScope(e.target.value as SearchScope)}
                className="mr-2 inline-flex h-9 items-center rounded-lg border border-[#D9DEEC] bg-[#EEF1FA] px-2.5 text-xs font-bold text-[#26335F] outline-none"
              >
                <option value="products">Products</option>
                <option value="orders">Orders</option>

              </select>

              <SearchIcon className="mr-2 h-4 w-4 text-muted-foreground" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search products or orders…"
                className="h-8 flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
              />
              {isSearching && (
                <Loader2 className="ml-2 h-4 w-4 animate-spin text-primary" />
              )}
            </form>

            {searchDropdown}
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {!statusLoading && (
              <span
                className={`hidden items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-[11px] font-bold lg:inline-flex ${statusChipClass(
                  subStatus
                )}`}
              >
                <span
                  className={`inline-block h-1.5 w-1.5 rounded-full ${statusDotClass(
                    subStatus
                  )}`}
                />
                Subscription: {statusLabel(subStatus)}
              </span>
            )}

            

            <a
              href={storeUrl}
              target="_blank"
              rel="noreferrer"
              className="ls-focus-ring hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#20B486] text-white shadow-sm hover:bg-[#199A74] md:inline-flex"
              aria-label="View Store"
              title="View Store"
            >
              <Store className="h-4 w-4" />
            </a>
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                setMobileSearchOpen((current) => !current);
                setShowSearchDropdown(false);
                setNotificationsOpen(false);
                setAccountOpen(false);
              }}
              aria-label="Open dashboard search"
              aria-expanded={mobileSearchOpen}
              className="ls-focus-ring inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#C8D4E2] bg-white text-[#334155] md:border-[#40518F] md:bg-[#2A3A74] md:text-white md:hidden"
            >
              <SearchIcon className="h-5 w-5" />
            </button>
            <Link
  prefetch={false}
  href="/settings"
  className="ls-focus-ring hidden h-10 w-10 items-center justify-center rounded-xl border border-[#C8D4E2] bg-white text-[#334155] md:border-[#40518F] md:bg-[#2A3A74] md:text-white hover:bg-[#344785] md:inline-flex"
  aria-label="Settings"
  title="Settings"
>
  <Settings2 className="h-4 w-4" />
</Link>
            <div className="relative z-[70]" ref={notifRef}>
              <button
                type="button"
                onClick={toggleNotifications}
                className="ls-focus-ring relative inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#C8D4E2] bg-white text-[#334155] md:border-[#40518F] md:bg-[#2A3A74] md:text-white hover:bg-[#344785]"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute right-0.5 top-0.5 inline-flex min-h-[16px] min-w-[16px] items-center justify-center rounded-full bg-[#ff5a8a] px-1 text-[10px] font-semibold text-white ring-2 ring-[#182451]">
                    {unreadCount > 9 ? "9+" : unreadCount}
                  </span>
                )}
              </button>

              {notificationsOpen && (
                <div className="absolute right-0 top-full mt-2 w-[21rem] max-w-[calc(100vw-1rem)] overflow-hidden rounded-2xl border border-border bg-card shadow-[0_20px_60px_rgba(25,35,75,0.18)]">
                  <div className="flex items-center justify-between border-b border-slate-100 px-3 py-3">
                    <span className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                      Notifications
                    </span>
                    {notifications.length > 0 && (
                      <button
                        type="button"
                        onClick={markAllNotificationsRead}
                        className="text-[11px] font-medium text-primary hover:text-heading"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>

                  <div className="max-h-72 overflow-y-auto">
                    {notifLoading && (
                      <div className="flex items-center gap-2 px-3 py-3 text-xs text-slate-500">
                        <Loader2 className="h-3 w-3 animate-spin" />
                        Loading…
                      </div>
                    )}

                    {!notifLoading && notifications.length === 0 && (
                      <div className="px-3 py-4 text-xs text-slate-500">
                        No recent notifications.
                      </div>
                    )}

                    {notifications.map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => {
                          setNotificationsOpen(false);
                          window.dispatchEvent(
                            new Event("letzshopy:navigation-start")
                          );
                          router.push(`/orders/${n.order_id}`);
                        }}
                        className="flex w-full items-start gap-2 px-3 py-3 text-left hover:bg-muted/60"
                      >
                        <div
                          className={`mt-0.5 flex h-6 w-6 items-center justify-center rounded-full text-white ${
                            n.type === "upi_pending"
                              ? "bg-rose-500"
                              : "bg-violet-500"
                          }`}
                        >
                          {n.type === "upi_pending" ? (
                            <CreditCard className="h-3 w-3" />
                          ) : (
                            <ShoppingBag className="h-3 w-3" />
                          )}
                        </div>

                        <div className="flex-1">
                          <div className="text-[12px] font-semibold text-slate-900">
                            {n.type === "upi_pending"
                              ? `Pending UPI verification #${n.order_number}`
                              : `New order #${n.order_number}`}
                          </div>
                          <div className="mt-0.5 text-[11px] text-slate-500">
                            {n.message}
                          </div>
                          <div className="mt-1 flex items-center justify-between text-[11px] text-slate-400">
                            <span>{n.customer || "Customer"}</span>
                            <span>₹{n.total}</span>
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center justify-between border-t border-slate-100 px-3 py-2">
                    <Link
                      prefetch={false}
                      href="/orders"
                      className="text-[11px] font-medium text-primary hover:text-heading"
                    >
                      View all orders
                    </Link>
                    {unreadCount === 0 && notifications.length === 0 && (
                      <span className="flex items-center gap-1 text-[10px] text-emerald-600">
                        <CheckCircle2 className="h-3 w-3" />
                        All caught up
                      </span>
                    )}
                  </div>
                </div>
              )}
            </div>

            <DashboardAccountMenu
              open={accountOpen}
              onOpenChange={setAccountOpen}
              onBeforeOpen={() => {
                setNotificationsOpen(false);
                setMobileSearchOpen(false);
                setShowSearchDropdown(false);
              }}
              context="dashboard"
              storeUrl={storeUrl}
              loginEmail={loginEmail}
            />
          </div>
        </div>

        <div
          className={[
            "relative z-10 border-t border-[#DCE2EA] bg-[#F2F4F7] px-3 pb-3 pt-2 md:hidden",
            mobileSearchOpen ? "block" : "hidden",
          ].join(" ")}
        >
  <div className="relative" ref={mobileSearchRef}>
    <div className="mb-2 grid grid-cols-2 rounded-xl bg-[#F2F6FC] p-1">
      <button
        type="button"
        onClick={() => setSearchScope("products")}
        aria-label="Search products"
        aria-pressed={searchScope === "products"}
        className={[
          "min-h-10 rounded-xl px-3 text-sm font-semibold transition",
          searchScope === "products"
            ? "bg-white text-[#26335F] shadow-sm"
            : "text-slate-500",
        ].join(" ")}
      >
        Products
      </button>

      <button
        type="button"
        onClick={() => setSearchScope("orders")}
        aria-label="Search orders"
        aria-pressed={searchScope === "orders"}
        className={[
          "min-h-10 rounded-xl px-3 text-sm font-semibold transition",
          searchScope === "orders"
            ? "bg-white text-[#26335F] shadow-sm"
            : "text-slate-500",
        ].join(" ")}
      >
        Orders
      </button>
    </div>
    <form onSubmit={handleSearchSubmit}>
      <div className="flex h-12 items-center rounded-xl border border-white/15 bg-white px-3 shadow-sm">
        <SearchIcon className="h-5 w-5 shrink-0 text-primary" />

        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={mobileScopeLabel(searchScope)}
          className="ml-2 h-9 min-w-0 flex-1 bg-transparent text-[15px] text-foreground placeholder:text-muted-foreground focus:outline-none"
        />

        {isSearching ? (
          <Loader2 className="mr-2 h-4 w-4 shrink-0 animate-spin text-primary" />
        ) : null}
      </div>
    </form>
{searchDropdown}
  </div>
</div>
      </div>
    </header>
  );
}
