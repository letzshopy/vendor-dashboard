"use client";

import type { SessionStoreType } from "@/lib/session";
import { isStandaloneV1NavigationHrefAllowed } from "@/lib/storeCapabilities";

import Image from "next/image";
import Link from "next/link";
import {
  usePathname,
  useSearchParams,
} from "next/navigation";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentType,
} from "react";
import {
  ArrowLeft,
  ChevronDown,
  LayoutDashboard,
  LifeBuoy,
  Package,
  ReceiptIndianRupee,
  Settings2,
  ShoppingBag,
  X,
} from "lucide-react";

const BRAND_LOGO_URL =
  process.env.NEXT_PUBLIC_BRAND_LOGO_URL || "";

type Leaf = {
  href: string;
  label: string;
  ready?: boolean;
};

type Group = {
  key: string;
  label: string;
  icon: ComponentType<{
    className?: string;
  }>;
  items: Leaf[];
};

type SidebarProps = {
  open?: boolean;
  onClose?: () => void;
  locked?: boolean;
  storeType?: SessionStoreType;
};

function basePath(
  href: string
): string {
  try {
    return (
      new URL(
        href,
        "http://local"
      ).pathname || href
    );
  } catch {
    return href.split("?")[0];
  }
}

function itemMatches(
  pathname: string,
  currentTab: string | null,
  href: string
): boolean {
  const itemBase =
    basePath(href);

  if (
    itemBase ===
    "/settings"
  ) {
    const url =
      new URL(
        href,
        "http://local"
      );

    const tab =
      url.searchParams.get(
        "tab"
      );

    if (!tab) {
      return (
        pathname ===
        "/settings"
      );
    }

    const aliases:
      Record<
        string,
        string[]
      > = {
      profileAccount: [
        "profileAccount",
        "profile",
        "account",
      ],
      storeSettings: [
        "storeSettings",
        "general",
        "tax",
      ],
      shippingDelivery: [
        "shippingDelivery",
        "shipping",
        "shipmentFulfillment",
      ],
    };

    const accepted =
      aliases[tab] || [
        tab,
      ];

    return (
      pathname ===
        "/settings" &&
      (
        accepted.includes(
          currentTab ||
            ""
        ) ||
        (
          tab ===
            "profileAccount" &&
          currentTab ===
            null
        )
      )
    );
  }

  return (
    pathname ===
      itemBase ||
    (
      itemBase !== "/" &&
      pathname.startsWith(
        `${itemBase}/`
      )
    )
  );
}

function activeItemHref(
  group: Group,
  pathname: string,
  currentTab: string | null
): string | null {
  const matches = group.items
    .filter((item) =>
      itemMatches(
        pathname,
        currentTab,
        item.href
      )
    )
    .sort(
      (first, second) =>
        basePath(
          second.href
        ).length -
        basePath(
          first.href
        ).length
    );

  return matches[0]?.href || null;
}

function createOpenState(
  groups: Group[],
  activeGroupKey: string | null
): Record<string, boolean> {
  const state: Record<
    string,
    boolean
  > = {};

  for (const group of groups) {
    state[group.key] =
      group.key === activeGroupKey;
  }

  if (
    !activeGroupKey &&
    groups[0]
  ) {
    state[groups[0].key] = true;
  }

  return state;
}

const ALL_GROUPS: Group[] = [
  {
    key: "home",
    label: "Home",
    icon: LayoutDashboard,
    items: [
      {
        href: "/dashboard",
        label: "Dashboard",
        ready: true,
      },
    ],
  },
  {
    key: "catalog",
    label: "Catalog",
    icon: ShoppingBag,
    items: [
      {
        href: "/products/add",
        label: "Add Product",
        ready: true,
      },
      {
        href: "/products",
        label: "Products",
        ready: true,
      },
      {
        href: "/categories",
        label: "Categories",
        ready: true,
      },
      {
        href: "/menu",
        label: "Menu Layout",
        ready: true,
      },
      {
        href: "/media",
        label: "Media",
        ready: true,
      },
      {
        href: "/shoppable-videos",
        label: "Shoppable Videos",
        ready: true,
      },
      {
        href: "/trash",
        label: "Trash Bin",
        ready: true,
      },
    ],
  },
  {
    key: "sales",
    label: "Sales",
    icon: Package,
    items: [
      {
        href: "/orders",
        label: "Orders",
        ready: true,
      },
      {
        href: "/sales/payments",
        label: "Payments",
        ready: true,
      },
      {
        href:
          "/sales/shipment-details",
        label: "Shipment Details",
        ready: true,
      },
      {
        href:
          "/orders/packslips",
        label: "Packing Slips",
        ready: true,
      },
      {
        href: "/customers",
        label: "Customers",
        ready: true,
      },
      {
        href:
          "/sales/feedback",
        label: "Customer Feedback",
        ready: true,
      },
      {
        href:
          "/offers-discounts",
        label:
          "Offers & Discounts",
        ready: true,
      },
    ],
  },
  {
    key: "billing",
    label: "Reports & Billing",
    icon: ReceiptIndianRupee,
    items: [
      {
        href:
          "/billing/subscription",
        label: "Subscription",
        ready: true,
      },
      {
        href:
          "/subscription-bills",
        label:
          "Subscription Invoices",
        ready: true,
      },
      {
        href: "/order-invoices",
        label: "Order Invoices",
        ready: true,
      },
      {
        href: "/reports",
        label: "Reports",
        ready: true,
      },
    ],
  },
  {
    key: "support",
    label: "Support",
    icon: LifeBuoy,
    items: [
      {
        href:
          "/support/knowledge-base",
        label: "Knowledge Base",
        ready: true,
      },
      {
        href: "/support/faq",
        label: "FAQ",
        ready: true,
      },
      {
        href: "/support/tickets",
        label: "Tickets",
        ready: true,
      },
    ],
  },
  {
    key: "settings",
    label: "Settings",
    icon: Settings2,
    items: [
      {
        href: "/settings?tab=profileAccount",
        label: "Profile & Account",
        ready: true,
      },
      {
        href: "/settings?tab=storeSettings",
        label: "Store Settings",
        ready: true,
      },
      {
        href: "/settings?tab=shippingDelivery",
        label: "Shipping Delivery",
        ready: true,
      },
      {
        href: "/settings?tab=payments",
        label: "Payments",
        ready: true,
      },
      {
        href: "/settings?tab=setupSite",
        label: "Website Setup",
        ready: true,
      },
      {
        href: "/settings?tab=kyc",
        label: "KYC",
        ready: true,
      },
    ],
  },
];

export default function Sidebar({
  open = false,
  onClose,
  locked = false,
  storeType = "multisite",
}: SidebarProps) {
  const pathname =
    usePathname() || "/";

  const searchParams =
    useSearchParams();

  const currentTab =
    searchParams.get("tab");

  const navigationRef =
    useRef<HTMLElement | null>(
      null
    );

  const groups = useMemo(() => {
    const visibleGroups =
      storeType === "standalone"
        ? ALL_GROUPS
            .map((group) => ({
              ...group,
              items: group.items.filter((item) =>
                isStandaloneV1NavigationHrefAllowed(
                  storeType,
                  item.href
                )
              ),
            }))
            .filter((group) => group.items.length > 0)
        : ALL_GROUPS;

    if (!locked) {
      return visibleGroups;
    }

    return visibleGroups.filter(
      (group) =>
        group.key === "settings" ||
        group.key === "billing"
    );
  }, [locked, storeType]);

  const activeGroupKey =
    useMemo(() => {
      const activeGroup =
        groups.find(
          (group) =>
            activeItemHref(
              group,
              pathname,
              currentTab
            ) !== null
        );

      return (
        activeGroup?.key || null
      );
    }, [
      groups,
      pathname,
      currentTab,
    ]);

  const [
    groupOpen,
    setGroupOpen,
  ] = useState<
    Record<string, boolean>
  >(() =>
    createOpenState(
      groups,
      activeGroupKey
    )
  );

  useEffect(() => {
    setGroupOpen(
      createOpenState(
        groups,
        activeGroupKey
      )
    );
  }, [
    groups,
    activeGroupKey,
  ]);

  useEffect(() => {
    const navigation =
      navigationRef.current;

    if (!navigation) {
      return;
    }

    if (
      window.innerWidth < 768 &&
      !open
    ) {
      return;
    }

    let secondFrame = 0;

    const firstFrame =
      window.requestAnimationFrame(
        () => {
          secondFrame =
            window.requestAnimationFrame(
              () => {
                const activeItem =
                  navigation.querySelector<HTMLElement>(
                    '[aria-current="page"]'
                  );

                activeItem?.scrollIntoView({
                  block: "center",
                  inline: "nearest",
                });
              }
            );
        }
      );

    return () => {
      window.cancelAnimationFrame(
        firstFrame
      );

      if (secondFrame) {
        window.cancelAnimationFrame(
          secondFrame
        );
      }
    };
  }, [
    open,
    pathname,
    currentTab,
    activeGroupKey,
  ]);

  const settingsGroup =
    groups.find(
      (group) =>
        group.key === "settings"
    );

  function renderDesktopSettingsNavigation() {
    if (!settingsGroup) {
      return renderNavigation();
    }

    const selectedHref =
      activeItemHref(
        settingsGroup,
        pathname,
        currentTab
      );

    return (
      <div className="flex h-full min-h-0 flex-col bg-[#26366E]">
        <div className="border-b border-[#1D2A5A] bg-[#223064] px-3 py-3">
          <Link
            prefetch={false}
            href="/dashboard"
            className="ls-focus-ring flex min-h-10 items-center gap-2 rounded-xl px-3 text-[12px] font-bold text-indigo-100 transition hover:bg-[#314784] hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            Dashboard
          </Link>

          <div className="mt-2 px-3 pb-1">
            <div className="text-[10px] font-bold uppercase tracking-[0.12em] text-indigo-200/70">
              Store settings
            </div>
            <div className="mt-1 text-[17px] font-extrabold text-white">
              Settings
            </div>
          </div>
        </div>

        <nav
          ref={navigationRef}
          aria-label="Settings navigation"
          className="min-h-0 flex-1 overflow-y-auto bg-[#26366E] px-3 py-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          <div className="space-y-1">
            {settingsGroup.items.map(
              (item) => {
                const active =
                  selectedHref ===
                  item.href;

                return (
                  <Link
                    prefetch={false}
                    key={item.href}
                    href={item.href}
                    aria-current={
                      active
                        ? "page"
                        : undefined
                    }
                    className={[
                      "flex min-h-10 items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] font-semibold transition",
                      active
                        ? "bg-[#18A6C9] text-white shadow-sm"
                        : "text-indigo-100 hover:bg-[#314784] hover:text-white",
                    ].join(" ")}
                  >
                    <span
                      className={[
                        "h-1.5 w-1.5 shrink-0 rounded-full",
                        active
                          ? "bg-accent"
                          : "bg-white/25",
                      ].join(" ")}
                    />

                    <span className="min-w-0 flex-1 truncate">
                      {item.label}
                    </span>
                  </Link>
                );
              }
            )}
          </div>
        </nav>
      </div>
    );
  }

  function renderNavigation() {
    return (
      <div className="flex h-full min-h-0 flex-col">
        <div
          className="flex items-center justify-between border-b border-[#C8D4E2] bg-[#DCE6F2] px-3 pb-3 md:hidden"
          style={{
            paddingTop:
              "calc(0.75rem + var(--ls-safe-area-top))",
          }}
        >
          <div className="flex h-11 items-center rounded-xl bg-white px-3 shadow-[0_6px_18px_rgba(12,20,58,0.22)]">
            <div className="relative h-7 w-[8.25rem]">
              {BRAND_LOGO_URL ? (
                <Image
                  src={BRAND_LOGO_URL}
                  alt="LetzShopy"
                  fill
                  sizes="132px"
                  className="object-contain"
                />
              ) : (
                <div className="flex h-full items-center text-base font-bold text-[#1B2A8F]">
                  LetzShopy
                </div>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation"
            className="ls-focus-ring inline-flex h-10 w-10 items-center justify-center rounded-xl bg-white text-[#1F63D8]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav
          ref={navigationRef}
          aria-label="Dashboard navigation"
          className="min-h-0 flex-1 touch-pan-y space-y-1.5 overflow-y-auto overscroll-contain bg-[#E7EDF5] px-3 pb-[calc(1.5rem+var(--ls-safe-area-bottom))] pt-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:bg-[#26366E] md:pb-6 md:pt-4"
        >
          {locked && (
            <div className="mb-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-3 text-[13px] leading-5 text-amber-800">
              Dashboard locked. Only Settings
              and Subscription are available.
            </div>
          )}

          {groups.map((group) => {
            const Icon =
              group.icon;

            const selectedHref =
              activeItemHref(
                group,
                pathname,
                currentTab
              );

            const groupActive =
              selectedHref !== null;

            const expanded =
              Boolean(
                groupOpen[group.key]
              );

            return (
              <div
                key={group.key}
                className="space-y-1.5"
              >
                <button
                  type="button"
                  aria-expanded={expanded}
                  aria-controls={
                    `sidebar-group-${group.key}`
                  }
                  onClick={() =>
                    setGroupOpen(
                      (current) => {
                        const next:
                          Record<
                            string,
                            boolean
                          > = {};

                        for (
                          const item
                          of groups
                        ) {
                          next[item.key] =
                            item.key ===
                            group.key
                              ? !current[
                                  group.key
                                ]
                              : false;
                        }

                        return next;
                      }
                    )
                  }
                  className={[
                    "ls-focus-ring flex min-h-11 w-full items-center justify-between gap-3 rounded-xl px-2.5 py-1.5 text-left transition",
                    groupActive
                      ? "bg-[#1F63D8] text-white shadow-[0_6px_16px_rgba(31,99,216,0.20)] md:bg-[#18A6C9] md:text-white md:shadow-[0_10px_24px_rgba(10,18,50,0.26)]"
                      : "text-[#334155] hover:bg-white/70 md:text-indigo-50 md:hover:bg-[#314784]",
                  ].join(" ")}
                >
                  <span className="flex min-w-0 items-center gap-3">
                    <span
                      className={[
                        "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition",
                        groupActive
                          ? "bg-white text-[#1F63D8] shadow-sm md:text-[#18A6C9]"
                          : "bg-white/75 text-[#64748B] shadow-none md:bg-[#314784] md:text-white md:shadow-sm",
                      ].join(" ")}
                    >
                      <Icon className="h-[18px] w-[18px]" />
                    </span>

                    <span className="truncate text-[14px] font-semibold">
                      {group.label}
                    </span>
                  </span>

                  <ChevronDown
                    className={[
                      "h-4 w-4 shrink-0 transition-transform duration-200",
                      groupActive ? "text-white" : "text-[#94A3B8] md:text-indigo-200/80",
                      expanded
                        ? "rotate-180"
                        : "",
                    ].join(" ")}
                  />
                </button>

                {expanded && (
                  <div
                    id={
                      `sidebar-group-${group.key}`
                    }
                    className="ml-[1.35rem] space-y-1 border-l border-[#DCE5F1] pl-3 md:border-[#40518F]"
                  >
                    {group.items.map(
                      (item) => {
                        const active =
                          selectedHref ===
                          item.href;

                        return (
                          <Link
                            prefetch={false}
                            key={item.href}
                            href={
                              item.ready
                                ? item.href
                                : "#"
                            }
                            aria-current={
                              active
                                ? "page"
                                : undefined
                            }
                            onClick={(
                              event
                            ) => {
                              if (
                                !item.ready
                              ) {
                                event.preventDefault();

                                return;
                              }

                              onClose?.();
                            }}
                            className={[
                              "flex min-h-11 items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] font-medium transition",
                              active
                                ? "bg-[#EEF5FF] !text-[#1F63D8] shadow-none md:bg-white md:!text-[#1F2A5A] md:shadow-sm"
                                : "text-[#64748B] hover:bg-[#F7F9FC] hover:text-[#17233C] md:text-indigo-100/85 md:hover:bg-[#314784] md:hover:text-white",
                            ].join(" ")}
                          >
                            <span
                              className={[
                                "h-1.5 w-1.5 shrink-0 rounded-full",
                                active
                                  ? "bg-[#1F63D8] md:bg-[#18A6C9]"
                                  : "bg-[#CBD5E1] md:bg-white/25",
                              ].join(" ")}
                            />

                            <span
                              className={[
                                "min-w-0 flex-1 truncate",
                                active
                                  ? "!text-[#1F63D8] md:!text-[#1F2A5A]"
                                  : "",
                              ].join(" ")}
                            >
                              {item.label}
                            </span>

                            {!item.ready && (
                              <span className="rounded-full bg-[#314784] px-2 py-0.5 text-[9px] uppercase tracking-wide text-indigo-100">
                                Soon
                              </span>
                            )}
                          </Link>
                        );
                      }
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </nav>
      </div>
    );
  }

  return (
    <>
      <aside className="sticky top-[68px] hidden h-[calc(100dvh-68px)] w-[252px] shrink-0 overflow-hidden border-r border-[#1D2A5A] bg-[#26366E] text-foreground md:block">
        {pathname === "/settings"
          ? renderDesktopSettingsNavigation()
          : renderNavigation()}
      </aside>

      <div
        className={[
          "fixed inset-0 z-[80] md:hidden",
          open
            ? "pointer-events-auto"
            : "pointer-events-none",
        ].join(" ")}
        aria-hidden={!open}
      >
        <button
          type="button"
          aria-label="Close navigation"
          onClick={onClose}
          className={[
            "absolute inset-0 h-full w-full bg-slate-950/45 backdrop-blur-[3px] transition-opacity duration-200",
            open
              ? "opacity-100"
              : "opacity-0",
          ].join(" ")}
        />

        <aside
          aria-label="Mobile dashboard navigation"
          className={[
            "absolute left-0 top-0 h-[100dvh] max-h-[100dvh] w-[84vw] max-w-[296px] overflow-hidden border-r border-[#C8D4E2] bg-[#E7EDF5] text-foreground shadow-[18px_0_50px_rgba(23,35,60,0.16)] transition-transform duration-200 ease-out",
            open
              ? "translate-x-0"
              : "-translate-x-full",
          ].join(" ")}
        >
          {renderNavigation()}
        </aside>
      </div>
    </>
  );
}
