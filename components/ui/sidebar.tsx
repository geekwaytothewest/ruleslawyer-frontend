"use client";
import React, { useState, useEffect, useSyncExternalStore } from "react";
import Link from "next/link";
import Image from "next/image";
import clsx from "clsx";
import { usePathname } from "next/navigation";
import { SignOut } from "../auth/signout-client";
import { Spinner } from "@heroui/react";
import usePermissions from "@/utilities/swr/usePermissions";
import { FaBuildingFlag, FaPeopleLine, FaAnglesLeft, FaAnglesRight, FaGift, FaRegIdBadge } from "react-icons/fa6";
import { IoLibrary } from "react-icons/io5";
import { GiMeeple, GiPawn } from "react-icons/gi";
import { SIDEBAR_STORAGE_KEY } from "@/utilities/constants";
import { isPlayAndWinKiosk } from "@/utilities/kiosk";
import { useUser } from "@auth0/nextjs-auth0";

// Below Tailwind's sm breakpoint, there's no room to expand beside the page.
const PHONE_QUERY = "(width < 40rem)";

function subscribeToPhone(onChange: () => void) {
  const query = window.matchMedia?.(PHONE_QUERY);
  query?.addEventListener("change", onChange);
  return () => query?.removeEventListener("change", onChange);
}

function useIsPhone() {
  return useSyncExternalStore(
    subscribeToPhone,
    () => window.matchMedia?.(PHONE_QUERY).matches ?? false,
    () => false
  );
}

export default function SideBar({
  initialCollapsed = false,
}: {
  initialCollapsed?: boolean;
}) {
  const { permissions, isLoading } = usePermissions();

  const { user } = useUser();

  const pathname = usePathname();

  // On a phone the expanded sidebar is a menu over the page: it starts closed,
  // and opening it isn't remembered. Elsewhere the cookie keeps the choice.
  const isPhone = useIsPhone();
  const [phoneMenuOpen, setPhoneMenuOpen] = useState(false);
  const [preferCollapsed, setPreferCollapsed] = useState(initialCollapsed);
  const collapsed = isPhone ? !phoneMenuOpen : preferCollapsed;
  const isOverlay = isPhone && phoneMenuOpen;

  useEffect(() => {
    if (!isOverlay) return;
    const closeOnEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPhoneMenuOpen(false);
    };
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [isOverlay]);

  const toggleCollapsed = () => {
    if (isPhone) {
      setPhoneMenuOpen((open) => !open);
      return;
    }
    setPreferCollapsed((prev) => {
      const next = !prev;
      document.cookie = `${SIDEBAR_STORAGE_KEY}=${next}; path=/; max-age=31536000; samesite=lax`;
      return next;
    });
  };

  if (isPlayAndWinKiosk(pathname)) return null;

  const privilegedOrgNonKioskCount = permissions.organizations.data.filter(
    (org) => org.readOnly || org.admin || org.librarian
  ).length;

  // Someone with one organization has a tab for it, which covers its pages
  // instead of the Organizations tab. Except for super admins, who don't get
  // them, some of those pages have tabs of their own.
  const hasSingleOrgTab = privilegedOrgNonKioskCount === 1;
  const onOrgPage = !!pathname?.startsWith("/dashboard/organization/");
  const onOrganizationsTab =
    pathname === "/dashboard/organizations" || (onOrgPage && !hasSingleOrgTab);
  const onSingleOrgTab =
    onOrgPage &&
    (!!permissions.user?.data?.superAdmin ||
      !["/conventions", "/games", "/collection"].some((page) =>
        pathname.includes(page)
      ));

  // For people whose conventions aren't all covered by their one organization.
  const conventionOrgCount = new Set(
    permissions.conventions.data.map((c) => c.convention.organizationId)
  ).size;
  const hasAllConventionsTab =
    conventionOrgCount > 1 ||
    (conventionOrgCount > 0 && permissions.organizations.data.length === 0) ||
    permissions.organizations.data.some((org) => org.kiosk) ||
    !!permissions.user?.data?.superAdmin;

  // A convention's own pages, like the librarian kiosk, don't have the
  // organization in the URL. They belong to All Conventions if it's there.
  const onConventionsTab =
    (!hasAllConventionsTab && !!pathname?.startsWith("/dashboard/convention/")) ||
    (hasSingleOrgTab &&
      !!pathname?.startsWith(
        `/dashboard/organization/${permissions.organizations.data[0].organizationId}/conventions`
      ));

  // Read-only viewers' collection pages don't have the organization in the URL.
  const onCollectionsTab =
    !!pathname?.startsWith("/dashboard/collection/") ||
    (hasSingleOrgTab &&
      !!pathname?.startsWith(
        `/dashboard/organization/${permissions.organizations.data[0].organizationId}/collection`
      ));

  // Badges, plays and prizes all come from having a badge, which accounts made
  // for running the library or a kiosk don't. Attendees without one yet still
  // get the tabs, as the badges page says how to add it.
  const isLibrarianOrKiosk = [
    ...permissions.organizations.data,
    ...permissions.conventions.data,
  ].some((p) => p.librarian || p.kiosk);
  const hasBadgeTabs = !isLibrarianOrKiosk || permissions.hasBadges !== false;

  // On a phone it always takes up the collapsed width, so the page never moves.
  const containerClass = clsx(
    "mr-10 max-sm:relative max-sm:w-16 max-sm:shrink-0",
    preferCollapsed ? "min-w-16" : "sm:min-w-48"
  );

  if (isLoading) {
    return (
      <div className={containerClass}>
        <div className="text-center bg-gwdarkgreen h-48 rounded-br-lg">
          <div className="flex flex-col items-center w-full pt-10">
            <Spinner aria-label="Loading..." />
            {/* v2's CircularProgress rendered its `label` as visible text; v3's
                Spinner only takes an aria-label, so keep the text alongside. */}
            <span className="mt-2 max-sm:text-sm">Loading...</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={containerClass}>
      {isOverlay && (
        // Tapping the page closes the menu. Keyboards have Escape and the toggle.
        <div
          aria-hidden="true"
          data-testid="sidebar-backdrop"
          className="fixed inset-0 z-30 bg-black/50"
          onClick={() => setPhoneMenuOpen(false)}
        />
      )}
      <div
        className={clsx(
          isOverlay &&
            "absolute left-0 top-0 z-40 w-48 rounded-br-lg bg-gwdarkblue shadow-xl"
        )}
      >
        <div className={clsx("flex bg-gwgreen border-b-2 border-gwblue", collapsed ? "justify-center" : "justify-end")}>
          <button
            type="button"
            onClick={toggleCollapsed}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-expanded={!collapsed}
            className="p-2 text-gwdarkblue hover:bg-gwlightblue hover:cursor-pointer"
          >
            {collapsed ? <FaAnglesRight aria-hidden="true" /> : <FaAnglesLeft aria-hidden="true" />}
          </button>
        </div>
        {/* Following a link closes the phone menu, even to the current page. */}
        <div onClick={() => setPhoneMenuOpen(false)}>
          {(privilegedOrgNonKioskCount > 1 ||
            permissions.user?.data?.superAdmin) && (
            <Link className="group" aria-label="Organizations" href="/dashboard/organizations">
              <div
                className={clsx(
                  "text-center border-b-2 border-gwblue group-hover:bg-gwlightblue group-hover:text-gwdarkblue p-2",
                  {
                    "bg-transparent": onOrganizationsTab,
                  },
                  {
                    "bg-gwgreen text-gwdarkblue border-right-2": !onOrganizationsTab,
                  }
                )}
              >
                <FaBuildingFlag
                  className={clsx(
                    "text-4xl mx-auto",
                    !collapsed && "mb-2",
                    {
                      "text-gwgreen group-hover:text-gwdarkblue": onOrganizationsTab,
                    },
                    {
                      "text-gwdarkblue": !onOrganizationsTab,
                    }
                  )}
                />

                {!collapsed && "Organizations"}
              </div>
            </Link>
          )}
          {hasSingleOrgTab && (
            <Link className="group"
              aria-label={permissions.organizations.data[0].organization.name}
              href={`/dashboard/organization/${permissions.organizations.data[0].organizationId}`}
            >
              <div
                className={clsx(
                  "text-center border-b-2 border-gwblue group-hover:bg-gwlightblue group-hover:text-gwdarkblue p-2",
                  {
                    "bg-transparent": onSingleOrgTab,
                  },
                  {
                    "bg-gwgreen text-gwdarkblue border-right-2": !onSingleOrgTab,
                  }
                )}
              >
                <FaBuildingFlag
                  className={clsx(
                    "text-4xl mx-auto",
                    !collapsed && "mb-2",
                    {
                      "text-gwgreen group-hover:text-gwdarkblue": onSingleOrgTab,
                    },
                    {
                      "text-gwdarkblue": !onSingleOrgTab,
                    }
                  )}
                />

                {!collapsed && permissions.organizations.data[0].organization.name}
              </div>
            </Link>
          )}
          { privilegedOrgNonKioskCount === 1 &&
            !permissions.user?.data?.superAdmin && (
            <Link className="group"
              aria-label="Conventions"
              href={`/dashboard/organization/${permissions.organizations.data[0].organizationId}/conventions`}
            >
              <div
                className={clsx(
                  "text-center border-b-2 border-gwblue group-hover:bg-gwlightblue group-hover:text-gwdarkblue p-2",
                  {
                    "bg-transparent": onConventionsTab,
                  },
                  {
                    "bg-gwgreen text-gwdarkblue border-right-2": !onConventionsTab,
                  }
                )}
              >
                <FaPeopleLine
                    className={clsx(
                      "text-4xl mx-auto",
                      !collapsed && "mb-2",
                      {
                        "text-gwgreen group-hover:text-gwdarkblue": onConventionsTab,
                      },
                      {
                        "text-gwdarkblue": !onConventionsTab,
                      }
                    )}
                  />

                {!collapsed && `${new Set(
                  permissions.conventions.data?.map(
                    (c: { convention: { organizationId: number } }) =>
                      c.convention.organizationId
                  )
                ).size > 1 ? `${permissions.organizations.data[0].organization.name} ` : ''} Conventions`}
              </div>
            </Link>
          )}
          {hasAllConventionsTab && (
              <Link className="group" aria-label="All Conventions" href={`/dashboard/conventions`}>
                <div
                  className={clsx(
                    "text-center border-b-2 border-gwblue group-hover:bg-gwlightblue group-hover:text-gwdarkblue p-2",
                    {
                      "bg-transparent": pathname?.startsWith(
                        `/dashboard/convention`
                      ),
                    },
                    {
                      "bg-gwgreen text-gwdarkblue border-right-2": !pathname?.startsWith(
                        `/dashboard/convention`
                      ),
                    }
                  )}
                >
                  <FaPeopleLine
                    className={clsx(
                      "text-4xl mx-auto",
                      !collapsed && "mb-2",
                      {
                        "text-gwgreen group-hover:text-gwdarkblue": pathname?.startsWith(
                          `/dashboard/convention`
                        ),
                      },
                      {
                        "text-gwdarkblue": !pathname?.startsWith(
                          `/dashboard/convention`
                        ),
                      }
                    )}
                  />

                  {!collapsed && "All Conventions"}
                </div>
              </Link>
            )}
          { privilegedOrgNonKioskCount === 1 &&
            !permissions.user?.data?.superAdmin && (
              <Link className="group"
                aria-label="Games"
                href={`/dashboard/organization/${permissions.organizations.data[0].organizationId}/games`}
              >
                <div
                  className={clsx(
                    "text-center border-b-2 border-gwblue group-hover:bg-gwlightblue group-hover:text-gwdarkblue p-2",
                    {
                      "bg-transparent border-right-0": pathname?.startsWith(
                        `/dashboard/organization/${permissions.organizations.data[0].organizationId}/games`
                      ),
                    },
                    {
                      "bg-gwgreen text-gwdarkblue border-right-2": !pathname?.startsWith(
                        `/dashboard/organization/${permissions.organizations.data[0].organizationId}/games`
                      ),
                    }
                  )}
                >
                  <GiPawn
                    className={clsx(
                      "text-4xl mx-auto",
                      !collapsed && "mb-2",
                      {
                        "text-gwgreen group-hover:text-gwdarkblue": pathname?.startsWith(
                          `/dashboard/organization/${permissions.organizations.data[0].organizationId}/games`
                        ),
                      },
                      {
                        "text-gwdarkblue": !pathname?.startsWith(
                          `/dashboard/organization/${permissions.organizations.data[0].organizationId}/games`
                        ),
                      }
                    )}
                  />

                  {!collapsed && "Games"}
                </div>
              </Link>
            )}
          {privilegedOrgNonKioskCount === 1 &&
            !permissions.user?.data?.superAdmin && (
              <Link className="group"
                aria-label="Collections"
                href={`/dashboard/organization/${permissions.organizations.data[0].organizationId}/collections`}
              >
                <div
                  className={clsx(
                    "text-center border-b-2 border-gwblue group-hover:bg-gwlightblue group-hover:text-gwdarkblue p-2",
                    {
                      "bg-transparent border-right-0": onCollectionsTab,
                    },
                    {
                      "bg-gwgreen text-gwdarkblue border-right-2": !onCollectionsTab,
                    }
                  )}
                >
                  <IoLibrary
                    className={clsx(
                      "text-4xl mx-auto",
                      !collapsed && "mb-2",
                      {
                        "text-gwgreen group-hover:text-gwdarkblue": onCollectionsTab,
                      },
                      {
                        "text-gwdarkblue": !onCollectionsTab,
                      }
                    )}
                  />

                  {!collapsed && "Collections"}
                </div>
              </Link>
            )}
          {hasBadgeTabs && (
            <>
              <Link className="group"
                aria-label="Your Badges"
                href="/dashboard/badges">
                <div
                  className={clsx(
                    "text-center border-b-2 border-gwblue group-hover:bg-gwlightblue group-hover:text-gwdarkblue p-2",
                    {
                      "bg-transparent border-right-0": pathname?.startsWith(
                        `/dashboard/badges`
                      ),
                    },
                    {
                      "bg-gwgreen text-gwdarkblue border-right-2": !pathname?.startsWith(
                        `/dashboard/badges`
                      ),
                    }
                  )}
                >
                  <FaRegIdBadge
                    className={clsx(
                      "text-4xl mx-auto",
                      !collapsed && "mb-2",
                      {
                        "text-gwgreen group-hover:text-gwdarkblue": pathname?.startsWith(
                          `/dashboard/badges`
                        ),
                      },
                      {
                        "text-gwdarkblue": !pathname?.startsWith(
                          `/dashboard/badges`
                        ),
                      }
                    )}
                  />

                  {!collapsed && "Your Badges"}
                </div>
              </Link>
              <Link className="group"
                aria-label="Your Plays"
                href="/dashboard/plays">
                <div
                  className={clsx(
                    "text-center border-b-2 border-gwblue group-hover:bg-gwlightblue group-hover:text-gwdarkblue p-2",
                    {
                      "bg-transparent border-right-0": pathname?.startsWith(
                        `/dashboard/play`
                      ),
                    },
                    {
                      "bg-gwgreen text-gwdarkblue border-right-2": !pathname?.startsWith(
                        `/dashboard/play`
                      ),
                    }
                  )}
                >
                  <GiMeeple
                    className={clsx(
                      "text-4xl mx-auto",
                      !collapsed && "mb-2",
                      {
                        "text-gwgreen group-hover:text-gwdarkblue": pathname?.startsWith(
                          `/dashboard/play`
                        ),
                      },
                      {
                        "text-gwdarkblue": !pathname?.startsWith(
                          `/dashboard/play`
                        ),
                      }
                    )}
                  />

                  {!collapsed && "Your Plays"}
                </div>
              </Link>
              <Link className="group"
                aria-label="Your Prizes"
                href="/dashboard/prizes">
                <div
                  className={clsx(
                    "text-center border-b-2 border-gwblue group-hover:bg-gwlightblue group-hover:text-gwdarkblue p-2",
                    {
                      "bg-transparent border-right-0": pathname?.startsWith(
                        `/dashboard/prizes`
                      ),
                    },
                    {
                      "bg-gwgreen text-gwdarkblue border-right-2": !pathname?.startsWith(
                        `/dashboard/prizes`
                      ),
                    }
                  )}
                >
                  <FaGift
                    className={clsx(
                      // It fills its box more than the other icons do.
                      "text-4xl mx-auto scale-90",
                      !collapsed && "mb-2",
                      {
                        "text-gwgreen group-hover:text-gwdarkblue": pathname?.startsWith(
                          `/dashboard/prizes`
                        ),
                      },
                      {
                        "text-gwdarkblue": !pathname?.startsWith(
                          `/dashboard/prizes`
                        ),
                      }
                    )}
                  />

                  {!collapsed && "Your Prizes"}
                </div>
              </Link>
            </>
          )}
        </div>
        <div className="text-center pt-10 pb-4 bg-gwdarkgreen min-h-48 rounded-br-lg">
          {user?.picture && (
            <Image
              className="mx-auto"
              src={user?.picture ?? ''}
              width={50}
              height={50}
              alt="Profile Picture"
            />
          )}

          {/* Names can be long email addresses. They wrap anywhere, and the zero
              width keeps them from widening the sidebar. */}
          {!collapsed && (
            <div className="w-0 min-w-full px-2 wrap-anywhere">
              {user?.name && <div>{user.name}</div>}
              {permissions.user?.data?.username && (
                <div>{permissions.user.data.username}</div>
              )}
            </div>
          )}
          <SignOut collapsed={collapsed} />
        </div>
      </div>
    </div>
  );
}
