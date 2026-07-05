import { useState } from "react";
import { LayoutDashboard, Calendar, BarChart3, Settings, LogOut, PanelLeftClose, PanelLeft, BrainCircuit, FileText, AlertTriangle, Trophy, Users, MessageSquare } from "lucide-react";
import { NavLink } from "@/components/NavLink";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { toast } from "sonner";
import StudyFlowLogo from "@/components/StudyFlowLogo";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
} from "@/components/ui/alert-dialog";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarFooter,
  useSidebar,
} from "@/components/ui/sidebar";

const navItems = [
  { title: "Dashboard", url: "/", icon: LayoutDashboard },
  { title: "Schedule", url: "/schedule", icon: Calendar },
  { title: "Quiz", url: "/quiz", icon: BrainCircuit },
  { title: "Question Paper", url: "/question-paper", icon: FileText },
  { title: "Competitive", url: "/competitive", icon: Trophy },
  { title: "Community", url: "/community", icon: Users },
  { title: "Community Settings", url: "/community-settings", icon: MessageSquare },
  { title: "Analytics", url: "/analytics", icon: BarChart3 },
  { title: "Settings", url: "/settings", icon: Settings },
];

export function AppSidebar() {
  const { state, toggleSidebar, isMobile, setOpenMobile } = useSidebar();
  const collapsed = state === "collapsed";
  const { signOut, user } = useAuth();
  const navigate = useNavigate();
  const [showSignOutDialog, setShowSignOutDialog] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const handleSignOut = async () => {
    setShowSignOutDialog(false);
    await signOut();
    navigate("/auth");
  };

  const handleSignOutAndDelete = async () => {
    if (!user) return;
    setDeleting(true);
    try {
      // Delete all user data from tables
      await Promise.all([
        supabase.from("tasks").delete().eq("user_id", user.id),
        supabase.from("focus_history").delete().eq("user_id", user.id),
        supabase.from("subjects").delete().eq("user_id", user.id),
        supabase.from("quiz_results").delete().eq("user_id", user.id),
        supabase.from("question_papers").delete().eq("user_id", user.id),
        supabase.from("profiles").delete().eq("user_id", user.id),
      ]);
      toast.success("All your data has been deleted.");
      setShowSignOutDialog(false);
      await signOut();
      navigate("/auth");
    } catch (err: any) {
      toast.error("Failed to delete data: " + err.message);
    } finally {
      setDeleting(false);
    }
  };

  const handleNavClick = () => {
    if (isMobile) {
      setOpenMobile(false);
    }
  };

  return (
    <>
      <Sidebar collapsible="icon" className="border-r-0">
        <SidebarContent className="glass-strong border-r-0 py-4">
          <div className="px-4 mb-6 flex items-center justify-between">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-primary/20 border border-primary/40 flex items-center justify-center flex-shrink-0">
                <StudyFlowLogo className="w-5 h-5 text-primary" />
              </div>
              {!collapsed && <span className="font-bold text-foreground text-lg truncate" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>StudyFlow</span>}
            </div>
            <button
              onClick={toggleSidebar}
              className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary/50 transition-all flex-shrink-0"
              title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            >
              {collapsed ? <PanelLeft className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
            </button>
          </div>
          <SidebarGroup data-tour="sidebar-nav">
            <SidebarGroupContent>
              <SidebarMenu>
                {navItems.map((item) => (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton asChild>
                      <NavLink
                        to={item.url}
                        end={item.url === "/"}
                        onClick={handleNavClick}
                        className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-muted-foreground hover:text-foreground hover:bg-secondary/50 transition-all"
                        activeClassName="bg-primary/15 text-primary border border-primary/20"
                      >
                        <item.icon className="w-5 h-5 flex-shrink-0" />
                        {!collapsed && <span className="font-medium">{item.title}</span>}
                      </NavLink>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>
        <SidebarFooter className="glass-strong border-r-0 border-t-0 p-4">
          <button onClick={() => setShowSignOutDialog(true)} className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-all w-full">
            <LogOut className="w-5 h-5 flex-shrink-0" />
            {!collapsed && <span className="font-medium">Sign Out</span>}
          </button>
        </SidebarFooter>
      </Sidebar>

      <AlertDialog open={showSignOutDialog} onOpenChange={setShowSignOutDialog}>
        <AlertDialogContent className="glass border-border">
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2 text-foreground">
              <AlertTriangle className="w-5 h-5 text-warning" />
              Sign Out
            </AlertDialogTitle>
            <AlertDialogDescription className="text-muted-foreground">
              Choose how you'd like to sign out. You can keep your data for next time, or permanently delete everything.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-col sm:flex-row gap-2">
            <AlertDialogCancel className="border-border text-foreground">Cancel</AlertDialogCancel>
            <button
              onClick={handleSignOut}
              className="inline-flex items-center justify-center rounded-md text-sm font-medium px-4 py-2 bg-primary text-primary-foreground hover:bg-primary/90 transition-colors"
            >
              Sign Out
            </button>
            <button
              onClick={handleSignOutAndDelete}
              disabled={deleting}
              className="inline-flex items-center justify-center rounded-md text-sm font-medium px-4 py-2 bg-destructive text-destructive-foreground hover:bg-destructive/90 transition-colors disabled:opacity-50"
            >
              {deleting ? "Deleting..." : "Sign Out & Delete All Data"}
            </button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
