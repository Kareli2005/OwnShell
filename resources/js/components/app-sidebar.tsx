import { Link, usePage } from "@inertiajs/react";
import {
    BookOpen,
    LayoutGrid,
    Server,
    Settings,
    SquareCode,
} from "lucide-react";
import AppLogo from "@/components/app-logo";
import { NavMain } from "@/components/nav-main";
import { NavUser } from "@/components/nav-user";
import {
    Sidebar,
    SidebarContent,
    SidebarFooter,
    SidebarHeader,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
} from "@/components/ui/sidebar";
import { dashboard, docs, settings } from "@/routes";
import { index as environments } from "@/routes/environments";
import { index as projects } from "@/routes/projects";
import type { NavItem } from "@/types";

const mainNavItems: NavItem[] = [
    {
        title: "Dashboard",
        href: dashboard(),
        icon: LayoutGrid,
    },
    {
        title: "Projects",
        href: projects(),
        icon: SquareCode,
    },
    {
        title: "Environments",
        href: environments(),
        icon: Server,
    },
    {
        title: "Docs",
        href: docs(),
        icon: BookOpen,
    },
    {
        title: "Settings",
        href: settings(),
        icon: Settings,
    },
];

export function AppSidebar() {
    const { auth } = usePage().props;
    const items = auth.user.is_admin
        ? mainNavItems
        : mainNavItems.filter((item) => item.title !== "Environments");

    return (
        <Sidebar collapsible="icon" variant="inset">
            <SidebarHeader>
                <SidebarMenu>
                    <SidebarMenuItem>
                        <SidebarMenuButton size="lg" asChild>
                            <Link href={dashboard()} prefetch>
                                <AppLogo />
                            </Link>
                        </SidebarMenuButton>
                    </SidebarMenuItem>
                </SidebarMenu>
            </SidebarHeader>

            <SidebarContent>
                <NavMain items={items} />
            </SidebarContent>

            <SidebarFooter>
                <NavUser />
            </SidebarFooter>
        </Sidebar>
    );
}
