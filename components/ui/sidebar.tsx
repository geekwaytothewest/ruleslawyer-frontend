"use client";
import React, { useState, useEffect, useRef, useSyncExternalStore } from "react";
import Link from "next/link";
import Image from "next/image";
import clsx from "clsx";
import { usePathname, useRouter } from "next/navigation";
import { SignOut } from "../auth/signout-client";
import { Spinner } from "@heroui/react";
import usePermissions from "@/utilities/swr/usePermissions";
import { FaBuildingFlag, FaPeopleLine, FaAnglesLeft, FaAnglesRight, FaGift, FaRegIdBadge } from "react-icons/fa6";
import { IoLibrary } from "react-icons/io5";
import { GiMeeple, GiPawn } from "react-icons/gi";
import { SIDEBAR_STORAGE_KEY } from "@/utilities/constants";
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
  const router = useRouter();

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

  const navRef = useRef<HTMLDivElement>(null);
  const hasRedirected = useRef(false);

  // /dashboard is an empty shell; once permissions load, send the user to their
  // first available section. The destination is read from the first rendered nav
  // link (rather than re-deriving the branching above) so it always matches what
  // the nav shows — including the orgs-less / conventions-only case. replace()
  // keeps the blank /dashboard out of history so Back doesn't bounce here.
  useEffect(() => {
    if (isLoading || hasRedirected.current || pathname !== "/dashboard") return;
    const target = navRef.current?.querySelector("a")?.getAttribute("href");
    if (target) {
      hasRedirected.current = true;
      router.replace(target);
    }
  }, [isLoading, pathname, router]);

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
        <div ref={navRef} onClick={() => setPhoneMenuOpen(false)}>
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
                    "bg-transparent": pathname?.startsWith(
                      `/dashboard/organization/${permissions.organizations.data[0].organizationId}/conventions`
                    ),
                  },
                  {
                    "bg-gwgreen text-gwdarkblue border-right-2": !pathname?.startsWith(
                      `/dashboard/organization/${permissions.organizations.data[0].organizationId}/conventions`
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
                          `/dashboard/organization/${permissions.organizations.data[0].organizationId}/conventions`
                        ),
                      },
                      {
                        "text-gwdarkblue": !pathname?.startsWith(
                          `/dashboard/organization/${permissions.organizations.data[0].organizationId}/conventions`
                        ),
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
          {((permissions.conventions.data?.length > 0 &&
            new Set(
              permissions.conventions.data?.map(
                (c: { convention: { organizationId: number } }) =>
                  c.convention.organizationId
              )
            ).size > 1) ||
            (permissions.conventions.data?.length > 0 &&
              permissions.organizations.data.length === 0) ||
            permissions.organizations.data.some(org => org.kiosk) ||
            permissions.user?.data?.superAdmin) && (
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
                      "bg-transparent border-right-0": pathname?.startsWith(
                        `/dashboard/organization/${permissions.organizations.data[0].organizationId}/collection`
                      ),
                    },
                    {
                      "bg-gwgreen text-gwdarkblue border-right-2": !pathname?.startsWith(
                        `/dashboard/organization/${permissions.organizations.data[0].organizationId}/collection`
                      ),
                    }
                  )}
                >
                  <IoLibrary
                    className={clsx(
                      "text-4xl mx-auto",
                      !collapsed && "mb-2",
                      {
                        "text-gwgreen group-hover:text-gwdarkblue": pathname?.startsWith(
                          `/dashboard/organization/${permissions.organizations.data[0].organizationId}/collection`
                        ),
                      },
                      {
                        "text-gwdarkblue": !pathname?.startsWith(
                          `/dashboard/organization/${permissions.organizations.data[0].organizationId}/collection`
                        ),
                      }
                    )}
                  />

                  {!collapsed && "Collections"}
                </div>
              </Link>
            )}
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
        </div>
        <div className="text-center pt-10 bg-gwdarkgreen h-48 rounded-br-lg ">
          {user?.picture && (
            <Image
              className="mx-auto"
              src={user?.picture ?? ''}
              width={50}
              height={50}
              alt="Profile Picture"
            />
          )}

          {(!collapsed && user?.name) ?? ""}
          <br/>
          <SignOut collapsed={collapsed} />
        </div>
      </div>
    </div>
  );
}
