import { useState } from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { HashRouter, Routes, Route } from "react-router-dom";

import MakeBill from "./pages/MakeBill";
import LastPauti from "./pages/LastPauti";
import Stock from "./pages/Stock";
import ViewBills from "./pages/ViewBills";
import AddProduct from "./pages/AddProduct";
import NotFound from "./pages/NotFound";

import PasswordPrompt from "./components/PasswordPrompt";

const queryClient = new QueryClient();

function ProtectedApp() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <HashRouter>
          <Routes>
            <Route path="/" element={<MakeBill />} />
            <Route path="/lastpauti" element={<LastPauti />} />
            <Route path="/stock" element={<Stock />} />
            <Route path="/viewbills" element={<ViewBills />} />
            <Route path="/addproduct" element={<AddProduct />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </HashRouter>
      </TooltipProvider>
    </QueryClientProvider>
  );
}

const App = () => {
  const [isUnlocked, setIsUnlocked] = useState(false);

  if (!isUnlocked) {
    return <PasswordPrompt onUnlock={() => setIsUnlocked(true)} />;
  }

  return <ProtectedApp />;
};

export default App;
