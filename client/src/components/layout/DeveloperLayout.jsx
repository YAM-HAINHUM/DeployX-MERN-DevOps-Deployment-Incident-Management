import { useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import DeveloperSidebar from './DeveloperSidebar';
import DeveloperTopBar from './DeveloperTopBar';
import { useTheme } from '../../context/useTheme';

const pageVariants = {
  initial: { opacity: 0, y: 12 },
  enter:   { opacity: 1, y: 0, transition: { duration: 0.28, ease: [0.16, 1, 0.3, 1] } },
  exit:    { opacity: 0, y: -8, transition: { duration: 0.14 } },
};

const DeveloperLayout = () => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();
  const { theme } = useTheme();

  return (
    <div className="app-frame" data-theme={theme} data-panel="developer">
      <div className="app-desktop">
        <DeveloperSidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
        <div className="flex-1 flex flex-col min-w-0">
          <DeveloperTopBar onMenuClick={() => setSidebarOpen(true)} />
          <main className="app-main">
            <AnimatePresence mode="wait">
              <motion.div
                key={location.pathname}
                variants={pageVariants}
                initial="initial"
                animate="enter"
                exit="exit"
                className="page-shell px-5 py-6 md:px-8 md:py-9 min-h-full"
              >
                <Outlet />
              </motion.div>
            </AnimatePresence>
          </main>
        </div>
      </div>
    </div>
  );
};

export default DeveloperLayout;
