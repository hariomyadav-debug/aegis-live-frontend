"use client";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import Cookies from "js-cookie";
import DialogContainer from "./components/DialogContainer";
import Header from "./components/Header/Header";
import Sidebar from "./components/SidebarComponents/Sidebar";
import SettingSidebar from "./setting/SettingSidebar";
import { Toaster } from "react-hot-toast";
import { ToastContainer } from "react-toastify";
import { AnimatePresence } from "framer-motion";
import { LiveKitProvider } from "./context/LiveKitContext";

export default function LayoutContent({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const isSettingsPage = pathname.startsWith("/setting");
  const isNotFound = pathname === "/not-found";
  const isBroadcast = pathname.startsWith("/live/broadcast");
  const isLiveViewer = pathname.startsWith("/live/") && !isBroadcast; // Add this line

  // ✅ Redirect logic here
  useEffect(() => {
    const token = Cookies.get("AegisLive_auth_token");

    const publicRoutes = ["/", "/not-found"];
    const isPublicRoute = publicRoutes.includes(pathname);

    if (!token && !isPublicRoute) {
      if (pathname !== "/") {
        router.replace("/");
      }
    }
  }, [pathname]);

  return (
    <LiveKitProvider>
      <>
        <DialogContainer />
        {/* Hide Header for not-found, broadcast, and live viewer pages */}
        {!isNotFound && !isBroadcast && !isLiveViewer && <Header />}

        <div className="flex">
          {/* Hide Sidebar for not-found, broadcast, and live viewer pages */}
          {!isNotFound && !isBroadcast && !isLiveViewer && (
            <>
              <div className={`${isSettingsPage ? "flex" : ""}`}>
                <Sidebar key="main" onNavigate={() => {}} />
                {isSettingsPage && (
                  <div className="lg:pl-[270px] hidden sm:block">
                    <SettingSidebar
                      key="settings"
                      onBack={() => history.back()}
                    />
                  </div>
                )}
              </div>
            </>
          )}

          <main
            className={`flex-1 ${
              !isNotFound && !isSettingsPage && !isBroadcast && !isLiveViewer ? "lg:ml-[270px]" : ""
            }`}
          >
            {children}
          </main>
        </div>

        <Toaster position="bottom-right" reverseOrder={false} />
        <ToastContainer
          position="top-right"
          autoClose={3000}
          hideProgressBar={true}
          newestOnTop
          closeOnClick
          rtl={false}
          draggable
          pauseOnHover
          theme="dark"
        />
      </>
    </LiveKitProvider>
  );
}
