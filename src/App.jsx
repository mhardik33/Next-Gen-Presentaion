import React, { useState, useEffect, useRef, useCallback } from 'react';
import editTracker from './editTracker.js';
import slidesContent from './slidesContent.js';
import {
  BrainCircuit, UserX, Database, Filter, Target, BarChart3,
  CheckCircle2, Video, Bot, FileText, Trello, Zap,
  MessageSquare, Search, AlertTriangle, PieChart,
  Scale, ShieldCheck, Cable, UserCheck, ArrowRight, ArrowDown, LayoutDashboard,
  Mic, Send, Loader2, Lock, FileWarning, ChevronRight, Menu, X, Maximize2, Minimize2,
  CalendarDays, Users, TrendingUp, SplitSquareHorizontal, Workflow, Bug, MessageSquareHeart,
  ListOrdered, LineChart, TestTube, Route, CircleDollarSign, HeartPulse, ShieldAlert, MonitorPlay, Lightbulb,
  Clock, Info, Layers, Printer, Cpu, Wrench, ServerCrash, ZoomIn
} from 'lucide-react';

// --- GEMINI API HELPER WITH EXPONENTIAL BACKOFF ---
const callGeminiAPI = async (prompt, history) => {
  const apiKey = ""; // In the Canvas environment, this is injected automatically
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-09-2025:generateContent?key=${apiKey}`;

  const systemInstruction = `You are an expert AI co-pilot helping Hardik Mehta present his Master's thesis to Allianz Technology executives. 
  Thesis Topic: Making AI Operational in Allianz Technology's Project Management Workflows.
  Key Concepts:
  - Contextual Implementation Gap: The disconnect between academic AI feasibility (complex math/estimation) and enterprise reality (data silos, trust, daily friction).
  - SLR Findings: Literature focuses on Planning & Monitoring.
  - Top 5 Priorities (from Allianz survey): 1. Meeting Minutes (UC14), 2. AI PM Assistant/RAG (UC02), 3. Automating Status Reports (UC12), 4. Routine Workflows (UC07), 5. Timeline Forecasting (UC04).
  - Roadmap: Wave 1 (Months 1-3) focuses on low-data dependency quick wins (UC14, UC12, UC07). Wave 2 (Months 4-9) focuses on data-intensive predictive tools (UC02, UC04) requiring Wave 1 governance.
  - Enablers: Data Governance, API Integration over Isolation, Human-in-the-Loop is mandatory.
  Answer the audience's questions concisely, professionally, and confidently based on this context. Keep answers to 2-3 short sentences.`;

  const payload = {
    contents: [
      ...history.map(msg => ({ role: msg.role === 'user' ? 'user' : 'model', parts: [{ text: msg.text }] })),
      { role: "user", parts: [{ text: prompt }] }
    ],
    systemInstruction: { parts: [{ text: systemInstruction }] }
  };

  const maxRetries = 5;
  const baseDelay = 1000;

  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        if (response.status === 429) throw new Error("Rate limited");
        throw new Error(`API Error: ${response.status}`);
      }

      const data = await response.json();
      return data.candidates?.[0]?.content?.parts?.[0]?.text || "No response generated.";
    } catch (error) {
      if (attempt === maxRetries - 1) throw error;
      const delay = baseDelay * Math.pow(2, attempt);
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }
};

// --- HELPER TO GENERATE STABLE HASHES FOR TEXT BLOCKS ---
const generateHash = (str) => {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) - hash) + str.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash).toString(36);
};

// --- HELPER FOR FIXED-ASPECT RATIO SLIDES ---
const FittedSlide = ({ children }) => {
  const [scale, setScale] = useState(1);
  const containerRef = useRef(null);

  useEffect(() => {
    const handleResize = () => {
      if (containerRef.current) {
        const { clientWidth, clientHeight } = containerRef.current;
        const scaleX = clientWidth / 1280;
        const scaleY = clientHeight / 720;
        setScale(Math.min(scaleX, scaleY));
      }
    };
    window.addEventListener('resize', handleResize);
    handleResize();
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  return (
    <div ref={containerRef} className="w-full h-full flex items-center justify-center overflow-hidden bg-slate-50 fitted-container">
      <div style={{ width: 1280, height: 720, transform: `scale(${scale})`, transformOrigin: 'center center', flexShrink: 0, position: 'relative', background: 'white', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}>
        {children}
      </div>
    </div>
  );
};

export default function App() {
  const [currentSlide, setCurrentSlide] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    const slideParam = params.get('slide');
    return slideParam ? parseInt(slideParam, 10) : 0;
  });
  const [sidebarTab, setSidebarTab] = useState('script'); // 'script' or 'qa'
  const [isPanelOpen, setIsPanelOpen] = useState(true); // Control sidebar visibility
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [expandedImage, setExpandedImage] = useState(null);
  const [isAudienceView, setIsAudienceView] = useState(false);
  const [isExportMenuOpen, setIsExportMenuOpen] = useState(false);

  // Resizable Sidebar State
  const [sidebarWidth, setSidebarWidth] = useState(30); // Percentage
  const [isDragging, setIsDragging] = useState(false);

  useEffect(() => {
    const handleMouseMove = (e) => {
      if (!isDragging) return;
      // Calculate width as percentage of total window width from the right
      let newWidth = ((window.innerWidth - e.clientX) / window.innerWidth) * 100;
      // Constrain between 20% and 50%
      if (newWidth < 20) newWidth = 20;
      if (newWidth > 50) newWidth = 50;
      setSidebarWidth(newWidth);
    };

    const handleMouseUp = () => {
      setIsDragging(false);
    };

    if (isDragging) {
      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
      // Disable text selection while dragging
      document.body.style.userSelect = 'none';
    } else {
      document.body.style.userSelect = '';
    }

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
      document.body.style.userSelect = '';
    };
  }, [isDragging]);

  // Custom Scripts State (loads from localStorage)
  const [customScripts, setCustomScripts] = useState(() => {
    try {
      const saved = localStorage.getItem('presentation_scripts');
      return saved ? JSON.parse(saved) : {};
    } catch (e) {
      return {};
    }
  });

  const saveTimeoutRef = useRef(null);

  const handleScriptChange = (e) => {
    const newScripts = { ...customScripts, [currentSlide]: e.target.value };
    setCustomScripts(newScripts);
    localStorage.setItem('presentation_scripts', JSON.stringify(newScripts));
    showSaveStatus();
  };

  // Q&A State
  const [qaInput, setQaInput] = useState('');
  const [qaHistory, setQaHistory] = useState([
    { role: 'model', text: "Hi Hardik! I'm your presentation co-pilot. If the audience asks a tough question about your thesis data, the SLR findings, or the roadmap, type it here and I'll suggest an answer." }
  ]);
  const [isTyping, setIsTyping] = useState(false);
  const chatEndRef = useRef(null);

  const slideContainerRef = useRef(null);
  const textBlocksRef = useRef({});

  // --- Toast & Badge State ---
  const [toast, setToast] = useState(null);
  const [pendingCount, setPendingCount] = useState(0);
  const toastTimeoutRef = useRef(null);

  const showToast = useCallback((message, type = 'success') => {
    if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    setToast({ message, type });
    toastTimeoutRef.current = setTimeout(() => setToast(null), 4000);
  }, []);

  const updatePendingBadge = useCallback(() => {
    setPendingCount(editTracker.getPendingCount());
  }, []);

  const showSaveStatus = () => {
    const el = document.getElementById('save-status-indicator');
    if (el) {
      el.innerText = 'Saving...';
      el.className = 'text-[10px] italic px-2 py-0.5 rounded transition-colors duration-300 bg-emerald-500/20 text-emerald-400 font-bold';
      if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
      saveTimeoutRef.current = setTimeout(() => {
        el.innerText = 'Auto-saved locally';
        el.className = 'text-[10px] italic px-2 py-0.5 rounded transition-colors duration-300 bg-slate-700/50 text-slate-500';
      }, 1000);
    }
  };

  // --- LIVE TEXT EDITING LOGIC (Production Engine) ---
  useEffect(() => {
    const container = slideContainerRef.current;
    if (!container) return;

    const cleanups = [];
    textBlocksRef.current = {};

    // Find all elements with data-edit-id and make them editable
    const editableNodes = container.querySelectorAll('[data-edit-id]');

    editableNodes.forEach(node => {
      const editId = node.dataset.editId;
      if (!editId || !slidesContent.hasOwnProperty(editId)) return;

      textBlocksRef.current[editId] = node;

      // Set baseline in tracker from slidesContent
      editTracker.setBaseline(editId, slidesContent[editId]);

      // Restore any in-progress edit from crash recovery
      const recovered = editTracker.getCurrent(editId);
      if (recovered !== null && recovered !== node.textContent) {
        node.textContent = recovered;
      }

      if (!isAudienceView) {
        node.setAttribute('contenteditable', 'plaintext-only');
        node.style.outline = 'none';
        node.style.transition = 'outline 0.15s ease, border-left 0.15s ease';

        // Hover indicator
        const onEnter = () => {
          if (document.activeElement !== node) {
            node.style.outline = '1px dashed rgba(0, 0, 0, 0.2)';
            node.style.outlineOffset = '2px';
          }
        };
        const onLeave = () => {
          if (document.activeElement !== node) {
            node.style.outline = 'none';
          }
        };
        // Focus indicator
        const onFocus = () => {
          node.style.outline = '2px solid rgba(0, 122, 179, 0.4)';
          node.style.outlineOffset = '2px';
        };
        const onBlur = () => {
          node.style.outline = 'none';
          // Record on blur for immediate save
          editTracker.recordEdit(editId, node.textContent);
          updatePendingBadge();
          // Sync to audience view
          const channel = new BroadcastChannel('presentation_sync');
          channel.postMessage({ type: 'TEXT_SYNC', slide: currentSlide, editId, text: node.textContent });
          channel.close();
          showSaveStatus();
        };
        // Input handler
        const onInput = () => {
          editTracker.recordEdit(editId, node.textContent);
          updatePendingBadge();
        };

        node.addEventListener('mouseenter', onEnter);
        node.addEventListener('mouseleave', onLeave);
        node.addEventListener('focus', onFocus);
        node.addEventListener('blur', onBlur);
        node.addEventListener('input', onInput);

        // Track all listeners for cleanup
        cleanups.push(
          () => node.removeEventListener('mouseenter', onEnter),
          () => node.removeEventListener('mouseleave', onLeave),
          () => node.removeEventListener('focus', onFocus),
          () => node.removeEventListener('blur', onBlur),
          () => node.removeEventListener('input', onInput)
        );
      }
    });

    // Update badge on slide change
    updatePendingBadge();

    // PROPER CLEANUP — removes all event listeners on slide change
    return () => cleanups.forEach(fn => fn());

  }, [currentSlide, isAudienceView]);
  useEffect(() => {
    // 1. Detect Mode
    const params = new URLSearchParams(window.location.search);
    const isAudience = params.get('view') === 'audience';
    setIsAudienceView(isAudience);

    // 2. Initialize Broadcast Channel
    const channel = new BroadcastChannel('presentation_sync');

    // 3. Message Handler
    const handleMessage = (event) => {
      const { type, slide, image, scrollPercent } = event.data;

      // Two-way Sync State (Slide & Image)
      if (type === 'STATE_SYNC') {
        if (slide !== undefined) {
          setCurrentSlide(prev => prev !== slide ? slide : prev);
        }
        if (image !== undefined) {
          setExpandedImage(prev => (prev?.src !== image?.src || (prev === null && image !== null) || (prev !== null && image === null)) ? image : prev);
        }
      }

      // Sync Scroll
      if (type === 'SCROLL_SYNC') {
        const container = document.getElementById('slide-scroll-container');
        if (container) {
          container.scrollTop = scrollPercent * (container.scrollHeight - container.clientHeight);
        }
      }
    };

    channel.onmessage = handleMessage;

    return () => channel.close();
  }, []); // Run once on mount

  // 5. Broadcast State Changes (Both Views)
  useEffect(() => {
    const channel = new BroadcastChannel('presentation_sync');
    channel.postMessage({
      type: 'STATE_SYNC',
      slide: currentSlide,
      image: expandedImage
    });
    channel.close();
  }, [currentSlide, expandedImage]);

  // 6. Scroll Sync Listener (Both Views)
  useEffect(() => {
    const handleScrollCapture = (e) => {
      // Only sync the specific scrollable container
      if (e.target.id === 'slide-scroll-container') {
        const { scrollTop, scrollHeight, clientHeight } = e.target;
        const scrollPercent = scrollTop / (scrollHeight - clientHeight);

        const channel = new BroadcastChannel('presentation_sync');
        channel.postMessage({ type: 'SCROLL_SYNC', scrollPercent });
        channel.close();
      }
    };

    // Use capture to catch the scroll event on the div
    window.addEventListener('scroll', handleScrollCapture, { capture: true });
    return () => window.removeEventListener('scroll', handleScrollCapture, { capture: true });
  }, []);

  const launchAudienceView = () => {
    const url = new URL(window.location.href);
    url.searchParams.set('view', 'audience');
    url.searchParams.set('slide', currentSlide);
    window.open(url.toString(), 'AudienceView', 'width=1280,height=720,menubar=no,toolbar=no,location=no,status=no');
  };

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e) => {
      // Don't navigate slides if typing in the Q&A box or editing a slide
      if (
        e.target.tagName === 'INPUT' ||
        e.target.tagName === 'TEXTAREA' ||
        e.target.isContentEditable ||
        e.target.hasAttribute('contenteditable') ||
        e.target.closest?.('[contenteditable]')
      ) {
        return;
      }
      if (e.key === 'Escape' && expandedImage) {
        setExpandedImage(null);
        return;
      }
      if (expandedImage) return;

      if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'PageDown') {
        e.preventDefault();
        nextSlide();
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault();
        prevSlide();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [currentSlide, expandedImage]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [qaHistory]);

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  const nextSlide = () => {
    if (currentSlide < slides.length - 1) setCurrentSlide(currentSlide + 1);
  };

  const prevSlide = () => {
    if (currentSlide > 0) setCurrentSlide(currentSlide - 1);
  };

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch (error) {
      // Ignore errors (browser permissions/user gesture constraints).
    }
  };

  const handleSaveToSource = async () => {
    const edits = editTracker.getPendingEdits();

    if (edits.length === 0) {
      showToast('No pending changes to save.', 'info');
      return;
    }

    try {
      const response = await fetch('/api/save-edits', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ edits })
      });

      const data = await response.json();
      if (data.success) {
        // Commit baselines in tracker
        editTracker.commitEdits(edits.map(e => e.editId));
        // Update the in-memory slidesContent so the page stays consistent
        edits.forEach(e => { slidesContent[e.editId] = e.newText; });
        updatePendingBadge();
        showToast(`✓ Saved ${data.savedCount} edit${data.savedCount !== 1 ? 's' : ''} to source.`, 'success');
        if (data.errors && data.errors.length > 0) {
          console.warn('Save warnings:', data.errors);
        }
      } else {
        showToast('Save failed: ' + (data.error || 'Unknown error'), 'error');
      }
    } catch (err) {
      showToast('Cannot reach save API. Is the dev server running?', 'error');
      console.error(err);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const handleExportHTML = () => {
    // Clone the print container
    const printContainer = document.querySelector('.print-container').cloneNode(true);

    // Apply localStorage text edits to the cloned print container
    const printSlides = printContainer.querySelectorAll('.print-slide');

    const findBlocksForExport = (node, blocksArr) => {
      if (node.nodeType !== Node.ELEMENT_NODE) return;
      if (['SVG', 'IMG', 'IFRAME', 'BUTTON'].includes(node.tagName)) return;

      let hasBlockChild = false;
      for (const child of node.childNodes) {
        if (child.nodeType === Node.ELEMENT_NODE) {
          if (!['SPAN', 'STRONG', 'EM', 'B', 'I', 'A', 'BR', 'SUP', 'SUB'].includes(child.tagName)) {
            hasBlockChild = true;
          }
        }
      }

      const isTextBlock = !hasBlockChild && node.textContent.trim().length > 0;
      if (isTextBlock) {
        blocksArr.push(node);
        return;
      }
      for (const child of node.childNodes) {
        findBlocksForExport(child, blocksArr);
      }
    };

    printSlides.forEach((slideEl, slideIndex) => {
      const visualContainer = slideEl.querySelector('.print-content');
      if (!visualContainer) return;

      const blocks = [];
      findBlocksForExport(visualContainer, blocks);

      const textBlocksMap = {};
      blocks.forEach((node) => {
        let originalText = node.dataset.originalText;
        if (!originalText) {
          originalText = node.innerHTML.trim();
        }
        const textHash = generateHash(originalText);
        const baseKey = `slide_v4_${slideIndex}_txt_${textHash}`;
        let key = baseKey;
        let dupIndex = 0;

        while (textBlocksMap[key]) {
          dupIndex++;
          key = `${baseKey}_${dupIndex}`;
        }
        textBlocksMap[key] = node;

        const savedHtml = localStorage.getItem(key);
        if (savedHtml !== null) {
          node.innerHTML = savedHtml;
        }
      });
    });

    // Fix 1: Convert all relative image paths to absolute URLs
    const images = printContainer.querySelectorAll('img'); images.forEach(img => {
      const src = img.getAttribute('src');
      if (src && (src.startsWith('/') || !src.includes('://'))) {
        img.src = window.location.origin + (src.startsWith('/') ? '' : '/') + src;
      }
    });

    const printContent = printContainer.innerHTML;
    const htmlTemplate = `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Allianz Thesis Presentation - Offline View</title>
    <script src="https://cdn.tailwindcss.com"></script>
    <style>
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;600;700;800&display=swap');
        
        body { 
            background-color: #f1f5f9; 
            padding: 2rem 0; 
            font-family: 'Inter', sans-serif;
            margin: 0;
        }
        
        .print-slide { 
            background: white; 
            margin: 0 auto 2.5rem auto; 
            width: 95%; 
            max-width: 1300px; 
            min-height: 700px;
            border-radius: 1rem; 
            box-shadow: 0 10px 15px -3px rgb(0 0 0 / 0.1);
            overflow: hidden;
            display: flex !important;
            flex-direction: column !important;
            border: 1px solid #e2e8f0;
        }
        
        .print-header {
            background: #003781;
            color: white;
            padding: 1.25rem 2rem;
            display: flex;
            justify-content: space-between;
            align-items: center;
        }
        
        .print-content {
            padding: 0;
            flex: 1;
            display: flex;
            flex-direction: column;
            background: white;
            position: relative;
        }

        /* Support for the 1400px virtual resolution from the print styles */
        .print-content > div {
            width: 100% !important;
            min-height: 600px;
        }

        /* Fix for scrollable slides - ensure they expand fully */
        #slide-scroll-container { 
            overflow: visible !important; 
            height: auto !important; 
            max-height: none !important;
        }

        /* Ensure colors and backgrounds are visible */
        * {
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
        }

        /* Methodology Slide (FittedSlide) scaling fix for static HTML */
        .fitted-container {
            display: flex !important;
            align-items: center !important;
            justify-content: center !important;
            width: 100% !important;
            min-height: 720px !important;
            background: #f8fafc !important;
        }

        svg { max-width: 100%; height: auto; }
    </style>
</head>
<body>
    <div class="max-w-[1400px] mx-auto px-4">
        <div class="mb-10 text-center">
            <h1 class="text-3xl font-extrabold text-[#003781] mb-1">Presentation Archive</h1>
            <p class="text-slate-500 font-medium">Hardik Mehta | Allianz Technology SE | ${new Date().toLocaleDateString()}</p>
        </div>
        ${printContent}
    </div>

    <script>
        // Scaling logic for the Methodology pyramid slide
        function fixScaling() {
            const containers = document.querySelectorAll('.fitted-container');
            containers.forEach(container => {
                const fittedDiv = container.querySelector('div[style*="transform"]');
                if (fittedDiv) {
                    const scale = container.clientWidth / 1280;
                    fittedDiv.style.transform = "scale(" + Math.min(scale, 1) + ")";
                    fittedDiv.style.transformOrigin = "center center";
                }
            });
        }
        window.addEventListener('resize', fixScaling);
        window.addEventListener('load', fixScaling);
        setTimeout(fixScaling, 100);
    </script>
</body>
</html>`;

    const blob = new Blob([htmlTemplate], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'Allianz-Thesis-Offline.html';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setIsExportMenuOpen(false);
  };

  const handleAskQuestion = async (e) => {
    e.preventDefault();
    if (!qaInput.trim() || isTyping) return;

    const userMsg = { role: 'user', text: qaInput };
    setQaHistory(prev => [...prev, userMsg]);
    setQaInput('');
    setIsTyping(true);

    try {
      const answer = await callGeminiAPI(userMsg.text, qaHistory);
      setQaHistory(prev => [...prev, { role: 'model', text: answer }]);
    } catch (error) {
      setQaHistory(prev => [...prev, { role: 'model', text: "⚠️ Sorry, I encountered an error connecting to the knowledge base. Please try again." }]);
    } finally {
      setIsTyping(false);
    }
  };

  const matrixUseCases = [
    { id: 1, category: "Agile & Planning", title: "Estimating Task Complexity / Story Points for Agile Planning", data: "Jira backlog history, sprint velocity", tools: ["Azure ML", "Jira", "Copilot M365"], icon: CalendarDays },
    { id: 5, category: "Agile & Planning", title: "Clustering, Splitting & Generating User Stories from Requirements", data: "Confluence requirements, Jira backlog", tools: ["Azure OpenAI", "Jira", "Copilot M365"], icon: SplitSquareHorizontal },
    { id: 11, category: "Agile & Planning", title: "Refining & Prioritizing Backlogs", data: "Jira user stories, sprint history", tools: ["Jira", "Azure OpenAI", "Copilot M365"], icon: ListOrdered },
    { id: 16, category: "Agile & Planning", title: "Optimizing Critical Path / Replanning Schedules", data: "Jira schedule data, budget constraints", tools: ["Azure ML", "Jira", "Power BI"], icon: Route },
    { id: 3, category: "Analytics & Forecasting", title: "Intelligent Resource Allocation / Skill-Based Staffing", data: "Jira assignments, HR skills, team availability", tools: ["Jira", "Azure ML", "Power BI"], icon: Users },
    { id: 4, category: "Analytics & Forecasting", title: "Forecasting Project Timeline Delays / Completion Dates", data: "Jira historicals, sprint velocity, team metrics", tools: ["Azure ML", "Jira", "Power BI"], icon: TrendingUp },
    { id: 8, category: "Analytics & Forecasting", title: "Predicting Software Defects / Enabling QA Intelligence", data: "DevOps code history, Jira defect logs", tools: ["Azure DevOps", "Azure ML", "Jira"], icon: Bug },
    { id: 17, category: "Analytics & Forecasting", title: "Forecasting Budget Overruns / Financial Costs", data: "SAP financial records, project cost history", tools: ["SAP", "Azure ML", "Power BI"], icon: CircleDollarSign },
    { id: 20, category: "Analytics & Forecasting", title: "Selecting Strategic Portfolios / Balancing Investment", data: "SAP financials, historical project performance", tools: ["Azure ML", "Power BI", "SAP"], icon: PieChart },
    { id: 2, category: "Knowledge & Docs", title: "AI PM Assistant / Knowledge Retrieval incl. Lessons Learned", data: "SharePoint docs, Confluence lessons learned", tools: ["Azure OpenAI RAG", "AI Search", "Confluence"], icon: BrainCircuit },
    { id: 9, category: "Knowledge & Docs", title: "Generating PM Planning Documentation (Charters/Scope/WBS)", data: "SharePoint templates, requirements docs", tools: ["Azure OpenAI", "Copilot M365", "SharePoint"], icon: FileText },
    { id: 10, category: "Knowledge & Docs", title: "Stakeholder Sentiment & Engagement Analytics", data: "Teams/email comms, Confluence feedback", tools: ["Azure OpenAI", "Power BI", "Teams"], icon: MessageSquareHeart },
    { id: 13, category: "Knowledge & Docs", title: "Detecting Ambiguity / Classifying Non-Functional Requirements", data: "Jira/Confluence user stories", tools: ["Azure OpenAI", "Jira", "Confluence"], icon: Search },
    { id: 14, category: "Knowledge & Docs", title: "Drafting Meeting Minutes, Transcripts & Standup Summaries", data: "Teams transcripts, audio recordings", tools: ["Copilot M365", "Teams", "Confluence"], icon: Mic },
    { id: 6, category: "Risk & Automation", title: "Monitoring Real-Time Project Risk Signals", data: "Jira issues, SharePoint risk registers", tools: ["Jira", "Power BI", "Azure ML"], icon: AlertTriangle },
    { id: 7, category: "Risk & Automation", title: "Automating Routine Workflows", data: "Jira status, Teams logs", tools: ["Power Automate", "Jira", "Azure OpenAI"], icon: Workflow },
    { id: 12, category: "Risk & Automation", title: "Compiling Automated Weekly Status & Progress Reports", data: "Jira sprint data, project metrics", tools: ["GenAI Lab + MCP", "Jira", "Power Automate"], icon: LineChart },
    { id: 15, category: "Risk & Automation", title: "Generating Automated Test Cases / Validation Scripts", data: "Jira user stories, Confluence requirements", tools: ["Azure OpenAI", "Jira", "Azure DevOps"], icon: TestTube },
    { id: 18, category: "Risk & Automation", title: "Monitoring Internal Team Morale & Burnout Signals", data: "Teams activity logs, Jira workload data", tools: ["Azure OpenAI", "Power BI", "Teams"], icon: HeartPulse },
    { id: 19, category: "Risk & Automation", title: "Scanning Historic Results Documents for Predicting Hidden Risks", data: "SharePoint archives, past risk registers", tools: ["Azure OpenAI RAG", "SharePoint", "AI Search"], icon: ShieldAlert }
  ];

  const matrixToolColors = {
    Jira: "bg-blue-100 text-blue-700",
    "Azure ML": "bg-fuchsia-100 text-fuchsia-700",
    "Copilot M365": "bg-green-100 text-green-700",
    "Azure OpenAI": "bg-indigo-100 text-indigo-700",
    "Azure OpenAI RAG": "bg-indigo-100 text-indigo-700",
    "Power BI": "bg-yellow-100 text-yellow-800",
    Confluence: "bg-sky-100 text-sky-700",
    SharePoint: "bg-teal-100 text-teal-700",
    "AI Search": "bg-rose-100 text-rose-700",
    "Power Automate": "bg-blue-100 text-blue-800",
    "Azure DevOps": "bg-violet-100 text-violet-700",
    Teams: "bg-indigo-100 text-indigo-600",
    SAP: "bg-sky-100 text-sky-800",
    "GenAI Lab + MCP": "bg-slate-200 text-slate-700"
  };

  const matrixCategoryConfig = {
    "Agile & Planning": { border: "border-blue-200", headerBg: "bg-blue-600", bg: "bg-blue-50", text: "text-blue-700", icon: CalendarDays },
    "Analytics & Forecasting": { border: "border-purple-200", headerBg: "bg-purple-600", bg: "bg-purple-50", text: "text-purple-700", icon: TrendingUp },
    "Knowledge & Docs": { border: "border-emerald-200", headerBg: "bg-emerald-600", bg: "bg-emerald-50", text: "text-emerald-700", icon: Lightbulb },
    "Risk & Automation": { border: "border-amber-200", headerBg: "bg-amber-500", bg: "bg-amber-50", text: "text-amber-700", icon: ShieldAlert }
  };

  const matrixCategories = ["Agile & Planning", "Analytics & Forecasting", "Knowledge & Docs", "Risk & Automation"];
  const challengeData = [
    { name: "Data quality & availability", instances: 49 },
    { name: "Human factors & change management", instances: 30 },
    { name: "Explainability & trust", instances: 23 },
    { name: "Integration & infrastructure", instances: 20 },
    { name: "Governance, security", instances: 16 }
  ];
  const pmPhaseData = [
    { name: "Planning", instances: 79 },
    { name: "Monitoring & Controlling", instances: 55 },
    { name: "Execution", instances: 43 },
    { name: "Initiation", instances: 9 },
    { name: "Closing", instances: 6 }
  ];
  const techData = [
    { name: 'Machine Learning', instances: 63 },
    { name: 'NLP', instances: 53 },
    { name: 'Generative AI', instances: 29 },
    { name: 'Predictive Analytics', instances: 23 },
    { name: 'General AI', instances: 18 },
    { name: 'Optimization Algorithms', instances: 9 },
    { name: 'RPA & Automation', instances: 1 },
  ];
  const dataRequirementsData = [
    { name: 'PM planning artefacts', instances: 37 },
    { name: 'Historical project performance', instances: 36 },
    { name: 'Requirements/backlog text', instances: 31 },
    { name: 'Risk/quality/compliance', instances: 19 },
    { name: 'Resource/skills/workforce', instances: 10 },
    { name: 'Communication/collaboration', instances: 8 },
    { name: 'Operational telemetry', instances: 8 },
    { name: 'Time tracking / activity', instances: 2 },
  ];
  const toolRequirementsData = [
    { name: 'PM/issue tracking tools', instances: 46 },
    { name: 'Data science & ML libraries', instances: 39 },
    { name: 'Foundation models & LLMs', instances: 20 },
    { name: 'AI assistants & copilots', instances: 9 },
    { name: 'Version control & eng systems', instances: 7 },
    { name: 'Collaboration tools', instances: 5 },
    { name: 'RAG & vector DB', instances: 5 },
    { name: 'Visualisation/BI', instances: 4 },
    { name: 'Enterprise PM/MIS systems', instances: 1 },
    { name: 'Time tracking tools', instances: 1 },
  ];
  const impactAreas = [
    { title: "Efficiency & Time", description: "Reduced manual effort, faster delivery cycles", icon: Clock },
    { title: "Predictability", description: "Improved estimation accuracy, timeline forecasting", icon: Target },
    { title: "Quality & Risk", description: "Early defect detection, risk mitigation", icon: ShieldCheck },
    { title: "Resource Optimization", description: "Skill-based staffing, workload balancing", icon: Users },
    { title: "Communication", description: "Enhanced transparency, stakeholder engagement", icon: MessageSquare }
  ];

  const slides = [
    {
      id: 0,
      title: "AI for Project Management",
      visual: (
        <div className="flex h-full w-full flex-col p-8 md:p-10">
          <div className="flex items-center justify-between gap-8 pb-6 border-b border-slate-200">
            <img
              src="/ppt-assets/Allianz%20Technology%20Logo.png"
              alt="Allianz Technology Logo"
              className="h-16 md:h-24 w-auto object-contain"
            />
            <img
              src="/ppt-assets/MBS%20logo.png"
              alt="MBS Logo"
              className="h-16 md:h-24 w-auto object-contain"
            />
          </div>

          <div className="flex-1 flex flex-col items-center justify-center text-center px-2">
            <div className="inline-block bg-[#e6f2f7] text-[#003781] text-xs font-bold px-3 py-1 rounded-full mb-5" data-edit-id="s0_badge">
              {slidesContent.s0_badge}
            </div>
            <h2 className="text-3xl md:text-5xl font-bold text-[#003781] leading-tight mb-4" data-edit-id="s0_title">
              {slidesContent.s0_title}
            </h2>
            <p className="text-lg md:text-2xl text-slate-700 max-w-4xl leading-snug mb-8" data-edit-id="s0_subtitle">
              {slidesContent.s0_subtitle}
            </p>

            <div className="space-y-2 text-slate-700">
              <p className="text-xl font-semibold text-slate-800" data-edit-id="s0_author">{slidesContent.s0_author}</p>
              <p className="text-sm md:text-base" data-edit-id="s0_affiliation">{slidesContent.s0_affiliation}</p>
              <p className="text-sm md:text-base" data-edit-id="s0_advisor1">
                {slidesContent.s0_advisor1}
              </p>
              <p className="text-sm md:text-base" data-edit-id="s0_advisor2">
                {slidesContent.s0_advisor2}
              </p>
            </div>
          </div>
        </div>
      ),
      script: "Good day everyone, and thank you for joining my Master Thesis Defense.\n\nMy topic is AI for Project Management: Making AI Operational in Allianz Technology's Project Management Workflows.\n\nI am Hardik Mehta. This work was completed at Allianz Technology SE under the academic supervision of Prof. Michael Bals and company supervision of Mr. Doran Holger Scholl."
    },
    {
      id: 1,
      title: "The Contextual Implementation Gap",
      visual: (
        <div className="relative flex flex-col md:flex-row h-full w-full items-center justify-center gap-4 p-4">
          <div className="w-full md:w-[26%] bg-slate-50 p-6 rounded-xl border border-slate-200 shadow-sm flex flex-col items-center text-center">
            <BrainCircuit className="w-24 h-24 text-[#003781] mb-4" />
            <h3 className="text-xl font-bold text-slate-800 mb-2" data-edit-id="s1_left_title">{slidesContent.s1_left_title}</h3>
            <p className="text-slate-600" data-edit-id="s1_left_desc">{slidesContent.s1_left_desc}</p>
          </div>

          <div className="w-full md:w-[52%] h-[34vh] md:h-full rounded-xl overflow-hidden shadow-sm bg-white">
            <img
              src="/ppt-assets/slide1-context-gap.png"
              alt="The Contextual Implementation Gap in Project Management"
              className="w-full h-full object-contain"
            />
          </div>

          <div className="w-full md:w-[26%] bg-[#f0f7fb] p-6 rounded-xl border border-[#b3d7e8] shadow-sm flex flex-col items-center text-center">
            <UserX className="w-24 h-24 text-[#007AB3] mb-4" />
            <h3 className="text-xl font-bold text-slate-800 mb-2" data-edit-id="s1_right_title">{slidesContent.s1_right_title}</h3>
            <p className="text-slate-600" data-edit-id="s1_right_desc">{slidesContent.s1_right_desc}</p>
          </div>
          <div className="absolute bottom-2 right-3 text-[9px] text-slate-500">Image source: ChatGPT</div>
        </div>
      ),
      script: "Raise your hand if you've heard the phrase 'AI will change how we work' in the last week. Now, keep it raised if you know exactly *how* to use it for your project deliveries today.\n\nThe motivation for this thesis goes back to when I first joined Allianz Technology as a working student. I observed a wide variety of projects and an even wider landscape of AI tools and technologies available to our project managers. Being part of the AI guide in the CDC team, and working closely with project managers to identify their pain points and workflows, I learned something crucial.\n\nEven with the availability of so many tools, there was always a gap. Project managers were simply not aware of how they could effectively integrate AI into their project management workflows using the data and technology already available to them.\n\nIn my research, I defined this as the Contextual Implementation Gap. The academic literature describes many AI use cases, but the heterogeneous terminology makes it impossible to compare them. More importantly, decision-makers lack a structured method to select which AI applications actually fit an enterprise's specific delivery constraints—like our data silos, privacy rules, and trust barriers here at Allianz.\n\nThe goal of this thesis was to bridge that gap: to form a single, go-to matrix of proven AI use cases, and understand their perceived value specifically in the Allianz environment."
    },
    {
      id: 30,
      title: "The AI Adoption Gap",
      visual: (
        <div className="relative flex h-full w-full items-center justify-center p-6">
          <div className="grid grid-cols-1 md:grid-cols-[1fr_1.1fr] gap-8 w-full max-w-7xl">
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-8 flex flex-col justify-center">
              <div className="inline-block bg-[#e6f2f7] text-[#003781] text-xs font-bold px-3 py-1 rounded-full mb-4 w-fit" data-edit-id="s30_badge">
                {slidesContent.s30_badge}
              </div>
              <h3 className="text-3xl font-extrabold text-[#003781] leading-tight mb-4" data-edit-id="s30_title">
                {slidesContent.s30_title}
              </h3>
              <p className="text-xl text-slate-700 mb-8 font-medium" data-edit-id="s30_subtitle">
                {slidesContent.s30_subtitle}
              </p>

              <div className="space-y-4">
                <div className="bg-[#f0f7fb] border-l-4 border-[#007AB3] p-5 rounded-r-xl shadow-sm">
                  <h4 className="text-sm font-bold uppercase tracking-wider text-[#003781] mb-2" data-edit-id="s30_context_label">{slidesContent.s30_context_label}</h4>
                  <p className="text-slate-700 text-base leading-relaxed italic" data-edit-id="s30_context_text">
                    {slidesContent.s30_context_text}
                  </p>
                </div>

                <div className="bg-amber-50 border-l-4 border-amber-500 p-5 rounded-r-xl shadow-sm">
                  <h4 className="text-sm font-bold uppercase tracking-wider text-amber-800 mb-2" data-edit-id="s30_problem_label">{slidesContent.s30_problem_label}</h4>
                  <p className="text-slate-700 text-base leading-relaxed" data-edit-id="s30_problem_text">
                    {slidesContent.s30_problem_text}
                  </p>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 flex items-center justify-center overflow-hidden">
              <img
                src="/ppt-assets/Gartner-Slide2.jpg"
                alt="Gartner AI Adoption Gap visual"
                className="w-full h-full max-h-[75vh] object-contain rounded-xl"
              />
            </div>
          </div>
          <div className="absolute bottom-2 right-3 text-[9px] text-slate-500">
            Source: Gartner / LinkedIn
          </div>
        </div>
      ),
      script: "This Gartner insight captures the core problem we are solving. AI capabilities are advancing rapidly, but enterprise adoption is still behind.\n\nThe reason is not a lack of tools. The real barrier is the Contextual Implementation Gap: organizations do not have a structured way to convert generic AI potential into prioritized, context-specific implementations that fit their real project environment.\n\nThis is exactly the gap my thesis addresses for Allianz Technology.\n\nThe gap is not just technology vs adoption — it’s innovation vs execution. Organizations that align AI with business transformation (not just experimentation) will close the gap and gain competitive advantage."
    },
    {
      id: 40,
      title: "Thesis Objectives",
      visual: (
        <div className="h-full w-full p-8 bg-slate-100 flex flex-col justify-center">
          <div className="max-w-5xl mx-auto w-full grid grid-cols-1 md:grid-cols-2 gap-6">
            {[
              { key: "s40_obj1", rq: "RQ1" },
              { key: "s40_obj2", rq: "RQ2, RQ6" },
              { key: "s40_obj3", rq: "RQ3, RQ4" },
              { key: "s40_obj4", rq: "RQ5" },
              { key: "s40_obj5", rq: "Primary RQ" },
              { key: "s40_obj6", rq: "Primary RQ" }
            ].map((obj, idx) => {
              const isPrimary = obj.rq === "Primary RQ";
              return (
                <div key={idx} className={`${isPrimary ? 'bg-[#003781] border-[#00285e] shadow-lg scale-[1.02]' : 'bg-white border-slate-200 shadow-sm'} p-6 rounded-2xl border flex items-start gap-5 hover:shadow-md transition-all`}>
                  <div className={`${isPrimary ? 'bg-[#004b9e]' : 'bg-[#e6f2f7]'} p-3 rounded-xl shrink-0`}>
                    <Target className={`w-6 h-6 ${isPrimary ? 'text-[#b3d7e8]' : 'text-[#003781]'}`} />
                  </div>
                  <div>
                    <p className={`${isPrimary ? 'text-white' : 'text-slate-800'} text-lg font-medium leading-snug mb-2`} data-edit-id={obj.key}>{slidesContent[obj.key]}</p>
                    <span className={`inline-block ${isPrimary ? 'bg-[#b3d7e8] text-[#003781]' : 'bg-[#003781] text-white'} text-[10px] font-bold px-2 py-0.5 rounded uppercase tracking-wider`}>{obj.rq}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ),
      script: "To address the Contextual Implementation Gap, this thesis was structured around six core objectives.\n\nFirst, we aimed to identify proven AI use cases in project management from existing literature to establish a baseline. Second, we analyzed which PM lifecycle phases benefit most and categorized these into specific impact themes.\n\nThird, we mapped the technical prerequisites, including the specific data and tools required for implementation. Fourth, we identified common challenges and practical mitigation strategies.\n\nMoving from research to reality, our primary focus was to evaluate the priorities and perceived value of these use cases specifically for Allianz Technology practitioners. Finally, all these insights culminated in a contextual roadmap for the top-five prioritized use cases, designed to guide implementation based on complexity and organizational readiness."
    },
    {
      id: 2,
      title: "Methodology",
      visual: (
        <FittedSlide>
          <div className="absolute inset-0 font-sans">
            {/* Gradients */}
            <svg style={{ position: 'absolute', width: 0, height: 0 }}>
              <defs>
                <linearGradient id='g6' x1='0%' y1='0%' x2='100%' y2='0%'><stop offset='0.0%' stopColor='#dadada' /><stop offset='20.0%' stopColor='#ffffff' /><stop offset='80.0%' stopColor='#ffffff' /><stop offset='100.0%' stopColor='#dadada' /></linearGradient>
                <linearGradient id='g9' x1='0%' y1='0%' x2='100%' y2='0%'><stop offset='0.0%' stopColor='#dadada' /><stop offset='20.0%' stopColor='#ffffff' /><stop offset='80.0%' stopColor='#ffffff' /><stop offset='100.0%' stopColor='#dadada' /></linearGradient>
                <linearGradient id='g10' x1='0%' y1='0%' x2='100%' y2='0%'><stop offset='0.0%' stopColor='#dadada' /><stop offset='20.0%' stopColor='#ffffff' /><stop offset='80.0%' stopColor='#ffffff' /><stop offset='100.0%' stopColor='#dadada' /></linearGradient>
                <linearGradient id='g13' x1='0%' y1='0%' x2='100%' y2='0%'><stop offset='0.0%' stopColor='#dadada' /><stop offset='20.0%' stopColor='#ffffff' /><stop offset='80.0%' stopColor='#ffffff' /><stop offset='100.0%' stopColor='#dadada' /></linearGradient>
              </defs>
            </svg>

            {/* Pyramid Layers (Bottom to Top) */}
            {/* Layer 13: Base Gray Bar */}
            <svg viewBox='0 0 2993239 253087' preserveAspectRatio='none' style={{ position: 'absolute', left: '113.097px', top: '481.492px', width: '699.770px', height: '59.168px', zIndex: 13 }}><path d="M 2993239 20955 L 2984119 5171 L 1507167 5171 C 1505602 5171, 1504037 5035, 1502539 4831 C 1502130 4831, 1501725 4694, 1501316 4626 C 1500160 4422, 1499000 4218, 1497844 3946 C 1497505 3878, 1497096 3742, 1496757 3674 C 1495325 3266, 1493897 2789, 1492468 2245 C 1492468 2245, 1492468 2245, 1492468 2245 C 1491039 1633, 1489680 953, 1488318 204 C 1488318 204, 1040911 136, 146167 0 L 0 253087 L 2859186 253087 L 2993239 20955 Z" fill="url(#g13)" /></svg>
            {/* Layer 12: Base Left Orange Tip */}
            <svg viewBox='0 0 222719 253087' preserveAspectRatio='none' style={{ position: 'absolute', left: '95.200px', top: '481.492px', width: '52.068px', height: '59.168px', zIndex: 12 }}><path d="M 146167 0 L 0 253087 L 76552 253087 L 222720 0 C 197678 0, 172160 0, 146167 0 Z" fill="#fba91e" /></svg>
            {/* Layer 5: Base Right Orange Connector */}
            <svg viewBox='0 0 1950420 347042' preserveAspectRatio='none' style={{ position: 'absolute', left: '412.680px', top: '477.484px', width: '455.976px', height: '81.133px', zIndex: 5 }}><path d="M 1944978 328197 C 1944978 328197, 1945251 327857, 1945317 327652 C 1945317 327584, 1945387 327448, 1945453 327380 C 1946201 326019, 1946952 324591, 1947563 323162 C 1947563 323094, 1947563 323026, 1947630 322958 C 1948175 321665, 1948653 320237, 1948992 318876 C 1949128 318536, 1949195 318128, 1949264 317787 C 1949537 316631, 1949740 315474, 1949946 314318 C 1949946 313909, 1950082 313569, 1950148 313161 C 1950354 311664, 1950421 310168, 1950421 308603 C 1950421 307038, 1950284 305541, 1950148 304045 C 1950148 303636, 1950012 303296, 1949946 302888 C 1949740 301731, 1949537 300575, 1949264 299418 C 1949195 299010, 1949058 298670, 1948992 298330 C 1948583 296969, 1948175 295540, 1947630 294248 C 1947630 294180, 1947630 294112, 1947563 294044 C 1946952 292615, 1946271 291186, 1945453 289825 C 1945453 289757, 1945387 289621, 1945317 289553 L 1789149 19118 C 1782278 7280, 1769688 0, 1756013 0 C 1742333 0, 1729678 7280, 1722873 19118 L 1577799 270436 L 38309 270436 C 17148 270436, 0 287580, 0 308739 C 0 329897, 17148 347042, 38309 347042 L 1912178 347042 C 1913743 347042, 1915308 346906, 1916806 346702 C 1917215 346702, 1917623 346566, 1918032 346498 C 1919188 346294, 1920411 346090, 1921501 345817 C 1921840 345750, 1922248 345613, 1922591 345545 C 1925584 344729, 1928375 343504, 1931027 342008 C 1931299 341872, 1931572 341667, 1931844 341531 C 1932864 340919, 1933884 340239, 1934838 339558 C 1935180 339286, 1935519 339082, 1935791 338810 C 1936948 337925, 1938037 336973, 1939057 335953 C 1939057 335953, 1939124 335884, 1939194 335816 C 1940283 334728, 1941234 333571, 1942187 332415 C 1942460 332143, 1942662 331802, 1942868 331462 C 1943616 330442, 1944297 329421, 1944978 328333 Z" fill="#fba91e" /></svg>

            {/* Layer 6: Second Level Gray Bar */}
            <svg viewBox='0 0 2608569 252746' preserveAspectRatio='none' style={{ position: 'absolute', left: '512.281px', top: '405.688px', width: '609.840px', height: '59.088px', zIndex: 6 }}><path d="M 1122361 3334 C 1122022 3470, 1121614 3538, 1121275 3606 C 1120115 3878, 1118959 4150, 1117803 4286 C 1117394 4286, 1116985 4422, 1116577 4490 C 1115081 4694, 1113517 4830, 1111952 4830 L 9117 4830 L 0 20614 L 134053 252747 L 2608570 252747 L 2462608 0 C 1128010 1429, 1125219 2517, 1122361 3334 Z" fill="url(#g6)" /></svg>
            {/* Layer 7: Second Level Blue Tip */}
            <svg viewBox='0 0 222513 252882' preserveAspectRatio='none' style={{ position: 'absolute', left: '1087.998px', top: '405.672px', width: '52.020px', height: '59.120px', zIndex: 7 }}><path d="M 76486 68 C 50490 68, 25042 68, 0 136 L 145961 252883 L 222514 252883 L 76486 0 Z" fill="#3ac6e1" /></svg>
            {/* Layer 4: Second Level Blue Connector */}
            <svg viewBox='0 0 1606804 401129' preserveAspectRatio='none' style={{ position: 'absolute', left: '456.507px', top: '401.584px', width: '375.644px', height: '93.777px', zIndex: 4 }}><path d="M 1601682 343640 L 1570449 289553 C 1563578 277715, 1550989 270436, 1537310 270436 L 372625 270436 L 227548 19118 C 220677 7280, 208087 0, 194411 0 C 180732 0, 168077 7280, 161272 19118 L 5103 289553 C 5103 289553, 5037 289757, 4967 289825 C 4220 291186, 3472 292615, 2857 294044 C 2857 294112, 2857 294248, 2791 294316 C 2246 295608, 1837 296969, 1429 298398 C 1292 298806, 1226 299146, 1156 299554 C 884 300711, 681 301867, 478 303024 C 478 303432, 342 303772, 272 304181 C 70 305677, 0 307174, 0 308739 C 0 310304, 136 311800, 272 313297 C 272 313705, 409 314046, 478 314454 C 681 315610, 884 316767, 1156 317924 C 1226 318332, 1362 318672, 1429 319080 C 1837 320441, 2246 321801, 2791 323162 C 2791 323230, 2791 323366, 2857 323434 C 3472 324863, 4153 326292, 4967 327652 C 4967 327720, 5037 327857, 5103 327925 C 5240 328129, 5376 328265, 5446 328469 C 6057 329557, 6805 330578, 7486 331530 C 7688 331870, 7961 332143, 8167 332483 C 9121 333639, 10071 334796, 11161 335884 C 11161 335884, 11297 335953, 11297 336020 C 12317 337041, 13407 337925, 14493 338810 C 14835 339082, 15174 339286, 15447 339558 C 16400 340239, 17420 340919, 18440 341531 C 18713 341736, 18985 341872, 19328 342076 C 20686 342824, 22049 343504, 23477 344117 C 23477 344117, 23477 344117, 23477 344117 C 24836 344661, 26268 345137, 27764 345545 C 28102 345681, 28511 345750, 28853 345817 C 30010 346090, 31166 346362, 32322 346498 C 32731 346498, 33140 346634, 33548 346702 C 35043 346906, 36608 347042, 38177 347042 L 1515128 347042 L 1535336 382012 C 1542413 394258, 1555275 401129, 1568545 401129 C 1575008 401129, 1581610 399496, 1587667 396027 C 1605971 385481, 1612231 362078, 1601682 343708 Z" fill="#3ac6e1" /></svg>

            {/* Layer 10: Third Level Gray Bar */}
            <svg viewBox='0 0 2244247 253155' preserveAspectRatio='none' style={{ position: 'absolute', left: '200.736px', top: '329.748px', width: '524.668px', height: '59.183px', zIndex: 10 }}><path d="M 2244111 21227 L 2234718 5239 L 1507164 5239 C 1505599 5239, 1504034 5103, 1502539 4898 C 1502130 4898, 1501721 4762, 1501313 4694 C 1500156 4490, 1498930 4286, 1497844 4014 C 1497502 3946, 1497093 3810, 1496754 3742 C 1493760 2926, 1490970 1701, 1488315 204 C 1488315 204, 1040908 136, 146164 0 L 0 253155 L 2110264 253155 L 2244247 21159 Z" fill="url(#g10)" /></svg>
            {/* Layer 11: Third Level Red Tip */}
            <svg viewBox='0 0 222716 253154' preserveAspectRatio='none' style={{ position: 'absolute', left: '182.823px', top: '329.748px', width: '52.067px', height: '59.183px', zIndex: 11 }}><path d="M 146164 0 L 0 253155 L 76552 253155 L 222717 0 C 197678 0, 172160 0, 146164 0 Z" fill="#f15f47" /></svg>
            {/* Layer 3: Third Level Red Connector */}
            <svg viewBox='0 0 1232617 400993' preserveAspectRatio='none' style={{ position: 'absolute', left: '493.012px', top: '325.748px', width: '288.166px', height: '93.746px', zIndex: 3 }}><path d="M 1227172 328197 C 1227172 328197, 1227444 327857, 1227514 327652 C 1227514 327584, 1227580 327448, 1227650 327380 C 1228398 326019, 1229145 324591, 1229757 323162 C 1229757 323094, 1229757 323026, 1229826 322958 C 1230371 321665, 1230846 320237, 1231185 318876 C 1231322 318536, 1231391 318127, 1231458 317787 C 1231730 316631, 1231936 315474, 1232139 314318 C 1232139 313909, 1232275 313569, 1232345 313161 C 1232548 311664, 1232617 310168, 1232617 308603 C 1232617 307038, 1232481 305541, 1232345 304045 C 1232345 303636, 1232209 303296, 1232139 302888 C 1231936 301731, 1231730 300575, 1231458 299418 C 1231391 299010, 1231255 298670, 1231185 298330 C 1230780 296969, 1230371 295540, 1229826 294248 C 1229826 294180, 1229826 294111, 1229757 294044 C 1229145 292615, 1228464 291186, 1227650 289825 C 1227650 289757, 1227580 289621, 1227514 289553 L 1071345 19118 C 1064471 7279, 1051885 0, 1038206 0 C 1024530 0, 1011871 7279, 1005066 19118 L 859992 270436 L 69495 270436 C 55815 270436, 43160 277715, 36355 289553 L 5123 343640 C -5427 361941, 837 385345, 19141 395891 C 25194 399360, 31730 400993, 38262 400993 C 51463 400993, 64391 394122, 71468 381808 L 91610 346838 L 1194441 346838 C 1196006 346838, 1197571 346702, 1199069 346498 C 1199478 346498, 1199887 346362, 1200295 346294 C 1201451 346090, 1202674 345886, 1203764 345613 C 1204103 345545, 1204512 345409, 1204854 345341 C 1207847 344525, 1210638 343300, 1213290 341803 C 1213562 341667, 1213835 341463, 1214107 341327 C 1215127 340715, 1216147 340034, 1217101 339354 C 1217443 339082, 1217782 338878, 1218054 338606 C 1219211 337721, 1220301 336769, 1221321 335748 C 1221321 335748, 1221387 335680, 1221457 335612 C 1222547 334524, 1223497 333435, 1224450 332211 C 1224723 331938, 1224926 331598, 1225132 331258 C 1225879 330238, 1226560 329217, 1227241 328128 Z" fill="#f15f47" /></svg>

            {/* Layer 9: Top Level Gray Bar */}
            <svg viewBox='0 0 1858899 307174' preserveAspectRatio='none' style={{ position: 'absolute', left: '599.919px', top: '241.259px', width: '443.346px', height: '71.600px', zIndex: 9 }}><path d="M 349354 136 C 346699 1633, 343908 2789, 340914 3674 C 340576 3810, 340167 3878, 339828 3946 C 338668 4218, 337512 4490, 336356 4626 C 335947 4626, 335538 4762, 335130 4830 C 333635 5035, 332070 5171, 330505 5171 L 40286 5171 L 0 75042 L 134053 307174 L 1858900 307174 L 1681503 0 C 793561 0, 349490 48, 349284 136 Z" fill="url(#g9)" /></svg>
            {/* Layer 8: Top Level Green Tip */}
            <svg viewBox='0 0 253952 307174' preserveAspectRatio='none' style={{ position: 'absolute', left: '1000.728px', top: '241.047px', width: '59.370px', height: '71.812px', zIndex: 8 }}><path d="M 76552 0 C 50560 0, 25042 0, 0 0 L 177400 307174 L 253952 307174 L 76552 0 Z" fill="#6ea56c" /></svg>
            {/* Layer 2: Top Level Green Connector */}
            <svg viewBox='0 0 857761 401129' preserveAspectRatio='none' style={{ position: 'absolute', left: '544.129px', top: '249.848px', width: '200.530px', height: '93.777px', zIndex: 2 }}><path d="M 852557 343368 L 820710 289281 C 813839 277579, 801249 270436, 787710 270436 L 372625 270436 L 227548 19118 C 220677 7279, 208087 0, 194408 0 C 180732 0, 168077 7279, 161272 19118 L 5103 289553 C 5103 289553, 5037 289757, 4967 289825 C 4220 291186, 3472 292615, 2857 294044 C 2857 294111, 2857 294180, 2791 294316 C 2246 295608, 1837 296969, 1429 298398 C 1292 298738, 1226 299146, 1156 299486 C 884 300643, 681 301799, 475 302956 C 475 303364, 339 303704, 272 304112 C 70 305609, 0 307106, 0 308671 C 0 310236, 136 311732, 272 313229 C 272 313637, 409 313977, 475 314386 C 681 315542, 884 316699, 1156 317855 C 1226 318264, 1362 318604, 1429 318944 C 1837 320305, 2246 321665, 2791 323026 C 2791 323094, 2791 323162, 2857 323298 C 3472 324727, 4150 326156, 4967 327516 C 4967 327584, 5037 327720, 5103 327788 C 5240 327993, 5376 328128, 5442 328333 C 6057 329421, 6805 330442, 7552 331462 C 7758 331802, 8031 332075, 8233 332415 C 9187 333571, 10141 334728, 11227 335816 C 11227 335816, 11297 335884, 11363 335953 C 12383 336973, 13473 337925, 14629 338810 C 14972 339082, 15244 339286, 15583 339558 C 16537 340239, 17557 340919, 18577 341531 C 18849 341667, 19122 341872, 19394 342008 C 22049 343504, 24836 344661, 27830 345545 C 28172 345681, 28581 345749, 28920 345817 C 30076 346090, 31232 346362, 32392 346498 C 32797 346498, 33206 346634, 33615 346702 C 35113 346906, 36678 347042, 38243 347042 L 765797 347042 L 786484 382284 C 793627 394394, 806423 401129, 819487 401129 C 826086 401129, 832754 399428, 838881 395823 C 857116 385073, 863173 361669, 852490 343436 Z" fill="#6ea56c" /></svg>

            {/* Layer 1: Top Beige Connector */}
            <svg viewBox='0 0 451237 455080' preserveAspectRatio='none' style={{ position: 'absolute', left: '580.634px', top: '161.383px', width: '105.492px', height: '106.390px', zIndex: 1 }}><path d="M 445792 328197 C 445792 328197, 446064 327857, 446134 327652 C 446134 327584, 446201 327448, 446270 327380 C 447018 326020, 447766 324591, 448377 323162 C 448377 323094, 448377 323026, 448447 322958 C 448992 321665, 449467 320237, 449806 318876 C 449942 318536, 450012 318128, 450078 317787 C 450351 316631, 450557 315474, 450759 314318 C 450759 313909, 450895 313569, 450965 313161 C 451168 311664, 451238 310168, 451238 308603 C 451238 307038, 451101 305541, 450965 304045 C 450965 303636, 450829 303296, 450759 302888 C 450557 301731, 450351 300575, 450078 299418 C 450012 299010, 449875 298670, 449806 298330 C 449400 296969, 448992 295540, 448447 294248 C 448447 294180, 448447 294112, 448377 294044 C 447766 292615, 447084 291186, 446270 289825 C 446270 289757, 446201 289621, 446134 289553 L 289966 19118 C 283091 7280, 270505 0, 256826 0 C 243150 0, 230491 7280, 223687 19118 L 67522 289553 C 67522 289553, 67522 289553, 67522 289553 L 5123 397728 C -5426 416029, 834 439433, 19141 449978 C 25195 453448, 31727 455080, 38193 455080 C 51394 455080, 64322 448209, 71399 435895 L 122707 346906 L 412925 346906 C 414490 346906, 416055 346770, 417553 346566 C 417962 346566, 418371 346430, 418779 346362 C 419936 346158, 421158 345954, 422248 345681 C 422587 345613, 422996 345477, 423338 345409 C 426332 344593, 429123 343368, 431774 341872 C 432046 341735, 432319 341531, 432591 341395 C 433611 340783, 434631 340103, 435585 339422 C 435927 339150, 436266 338946, 436539 338674 C 437695 337790, 438785 336837, 439805 335816 C 439805 335816, 439871 335748, 439941 335680 C 441031 334592, 441981 333503, 442935 332279 C 443207 332007, 443410 331666, 443616 331326 C 444363 330306, 445044 329285, 445726 328197 Z" fill="#d0ba94" /></svg>

            {/* Icons (Replacing Images) */}
            <div style={{ position: 'absolute', left: '480px', top: '424px', width: '38px', height: '38px', zIndex: 18 }} className="flex items-center justify-center bg-transparent"><ListOrdered className="w-full h-full text-slate-600" /></div>
            <div style={{ position: 'absolute', left: '717px', top: '347px', width: '38px', height: '38px', zIndex: 19 }} className="flex items-center justify-center bg-transparent"><Search className="w-full h-full text-white" /></div>
            <div style={{ position: 'absolute', left: '566px', top: '272px', width: '38px', height: '38px', zIndex: 20 }} className="flex items-center justify-center bg-transparent"><UserCheck className="w-full h-full text-white" /></div>
            <div style={{ position: 'absolute', left: '808px', top: '506px', width: '38px', height: '38px', zIndex: 21 }} className="flex items-center justify-center bg-transparent"><Route className="w-full h-full text-slate-600" /></div>
            <div style={{ position: 'absolute', left: '617px', top: '187px', width: '45px', height: '45px', zIndex: 30 }} className="flex items-center justify-center bg-transparent"><Target className="w-full h-full text-[#003781]" /></div>

            {/* Text Layers */}
            <div style={{ position: 'absolute', left: '131.874px', top: '490.073px', width: '46.651px', height: '42.006px', zIndex: 14, fontSize: '26.67px', fontWeight: 700, lineHeight: 1, color: '#fba91e', textAlign: 'center', display: 'flex', justifyContent: 'center', alignItems: 'center' }}>01</div>
            <div style={{ position: 'absolute', left: '1060.098px', top: '414.228px', width: '46.651px', height: '42.006px', zIndex: 15, fontSize: '26.67px', fontWeight: 700, lineHeight: 1, color: '#3ac6e1', textAlign: 'center', display: 'flex', justifyContent: 'center', alignItems: 'center' }}>02</div>
            <div style={{ position: 'absolute', left: '215.545px', top: '339.577px', width: '46.651px', height: '42.006px', zIndex: 16, fontSize: '26.67px', fontWeight: 700, lineHeight: 1, color: '#f15f47', textAlign: 'center', display: 'flex', justifyContent: 'center', alignItems: 'center' }}>03</div>
            <div style={{ position: 'absolute', left: '975px', top: '255px', width: '46.651px', height: '42.006px', zIndex: 17, fontSize: '26.67px', fontWeight: 700, lineHeight: 1, color: '#6ea56c', textAlign: 'center', display: 'flex', justifyContent: 'center', alignItems: 'center' }}>04</div>

            <div style={{ position: 'absolute', left: '261.580px', top: '330.865px', width: '82.137px', height: '54.931px', zIndex: 22, fontSize: '15.20px', fontWeight: 700, lineHeight: 1, color: '#1f2937', textAlign: 'center', display: 'flex', justifyContent: 'center', alignItems: 'center' }} data-edit-id="s2_layer_context_title">{slidesContent.s2_layer_context_title}</div>
            <div style={{ position: 'absolute', left: '356.282px', top: '327.835px', width: '332.603px', height: '63.009px', zIndex: 23, fontSize: '13.20px', fontWeight: 400, lineHeight: 1, color: '#595959', textAlign: 'left', display: 'flex', alignItems: 'center' }} data-edit-id="s2_layer_context_desc">{slidesContent.s2_layer_context_desc}</div>
            <div style={{ position: 'absolute', left: '196.636px', top: '494.920px', width: '68.528px', height: '32.313px', zIndex: 24, fontSize: '15.20px', fontWeight: 700, lineHeight: 1, color: '#1f2937', textAlign: 'center', display: 'flex', justifyContent: 'center', alignItems: 'center' }} data-edit-id="s2_layer_slr_title">{slidesContent.s2_layer_slr_title}</div>
            <div style={{ position: 'absolute', left: '265.164px', top: '479.571px', width: '518.462px', height: '63.009px', zIndex: 25, fontSize: '13.20px', fontWeight: 400, lineHeight: 1, color: '#595959', textAlign: 'left', display: 'flex', alignItems: 'center' }} data-edit-id="s2_layer_slr_desc">{slidesContent.s2_layer_slr_desc}</div>
            <div style={{ position: 'absolute', left: '899.669px', top: '260.797px', width: '77.517px', height: '32.313px', zIndex: 26, fontSize: '15.20px', fontWeight: 700, lineHeight: 1, color: '#1f2937', textAlign: 'center', display: 'flex', justifyContent: 'center', alignItems: 'center' }} data-edit-id="s2_layer_roadmap_title">{slidesContent.s2_layer_roadmap_title}</div>
            <div style={{ position: 'absolute', left: '626.016px', top: '245.661px', width: '254.782px', height: '63.009px', zIndex: 27, fontSize: '13.20px', fontWeight: 400, lineHeight: 1, color: '#595959', textAlign: 'right', display: 'flex', justifyContent: 'flex-end', alignItems: 'center' }} data-edit-id="s2_layer_roadmap_desc">{slidesContent.s2_layer_roadmap_desc}</div>
            <div style={{ position: 'absolute', left: '979.040px', top: '417.070px', width: '80.000px', height: '32.313px', zIndex: 28, fontSize: '15.20px', fontWeight: 700, lineHeight: 1, color: '#1f2937', textAlign: 'center', display: 'flex', justifyContent: 'center', alignItems: 'center' }} data-edit-id="s2_layer_synth_title">{slidesContent.s2_layer_synth_title}</div>
            <div style={{ position: 'absolute', left: '544.129px', top: '403.727px', width: '422.092px', height: '63.009px', zIndex: 29, fontSize: '13.20px', fontWeight: 400, lineHeight: 1, color: '#595959', textAlign: 'right', display: 'flex', justifyContent: 'flex-end', alignItems: 'center' }} data-edit-id="s2_layer_synth_desc">{slidesContent.s2_layer_synth_desc}</div>
          </div>
        </FittedSlide>
      ),
      script: "To study this and bridge that gap, I followed a systematic approach. First, I performed a Systematic Literature Review to extract proven use cases of AI from 62 academic papers. I analyzed how each use case impacts project management, which phases are benefited, what challenges are attached, and how they can be mitigated.\n\nThe review initially resulted in 114 use case instances. However, many were claiming the same use with different wordings. Hence, a systematic, code-based standardization was done on the raw dataset in order to have an exclusive but collectively exhaustive list.\n\nAfter identifying 20 standardized use cases, the next step was to understand their perceived value and implementation priority-by asking professionals to select their top 5-right here in our project management area. The survey was conducted across Allianz Technology projects. The initial analysis in my thesis was based on 29 responses, and as the survey is still active, we have received a total of 45 responses so far."
    },
    {
      id: 37,
      title: "Technology & Requirements Landscape",
      visual: (
        <div className="h-full w-full p-4 bg-slate-100">
          <div className="h-full bg-white rounded-xl border border-slate-200 shadow-sm p-6 flex flex-col overflow-hidden">
            <div className="mb-4 flex items-center justify-between gap-4">
              <p className="text-lg font-medium text-slate-500" data-edit-id="s37_subtitle">{slidesContent.s37_subtitle}</p>
              <div className="flex gap-2 text-xs font-bold uppercase tracking-wide">
                <span className="px-3 py-1.5 bg-indigo-100 text-indigo-700 rounded">Tech Category</span>
                <span className="px-3 py-1.5 bg-sky-100 text-sky-700 rounded">Data Needs</span>
                <span className="px-3 py-1.5 bg-amber-100 text-amber-700 rounded">Tooling</span>
              </div>
            </div>

            <div className="flex-1 grid grid-cols-12 gap-5 overflow-hidden">
              <div className="col-span-7 flex flex-col gap-5 overflow-hidden">
                <div className="bg-white rounded-xl border border-slate-200 overflow-hidden flex-1 flex flex-col">
                  <div className="bg-indigo-600 px-4 py-3 flex items-center justify-between shrink-0">
                    <h4 className="text-white font-bold text-sm flex items-center gap-2"><Cpu className="w-5 h-5" /> Core Tech Categories</h4>
                  </div>
                  <div className="p-4 space-y-2 flex-1 flex flex-col justify-center overflow-y-auto">
                    {techData.map((item, idx) => {
                      const max = Math.max(...techData.map((d) => d.instances));
                      const width = Math.max(8, Math.round((item.instances / max) * 100));
                      return (
                        <div key={item.name} className="grid grid-cols-[200px_1fr_60px] items-center gap-3 text-sm">
                          <span className="text-slate-700 font-semibold">{item.name}</span>
                          <div className="h-7 bg-indigo-100 rounded overflow-hidden">
                            <div className={`${idx === 0 ? 'bg-indigo-800' : 'bg-indigo-500'} h-full`} style={{ width: `${width}%` }} />
                          </div>
                          <span className="text-slate-600 font-bold text-right">{item.instances}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="bg-white rounded-xl border border-slate-200 overflow-hidden flex-1 flex flex-col">
                  <div className="bg-sky-600 px-4 py-3 flex items-center justify-between shrink-0">
                    <h4 className="text-white font-bold text-sm flex items-center gap-2"><Database className="w-5 h-5" /> Primary Data Requirements</h4>
                  </div>
                  <div className="p-4 space-y-2 flex-1 flex flex-col justify-center overflow-y-auto">
                    {dataRequirementsData.map((item, idx) => {
                      const max = Math.max(...dataRequirementsData.map((d) => d.instances));
                      const width = Math.max(8, Math.round((item.instances / max) * 100));
                      return (
                        <div key={item.name} className="grid grid-cols-[200px_1fr_60px] items-center gap-3 text-sm">
                          <span className="text-slate-700 font-semibold">{item.name}</span>
                          <div className="h-7 bg-sky-100 rounded overflow-hidden">
                            <div className={`${idx === 0 ? 'bg-sky-800' : 'bg-sky-500'} h-full`} style={{ width: `${width}%` }} />
                          </div>
                          <span className="text-slate-600 font-bold text-right">{item.instances}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="col-span-5 flex flex-col gap-5 overflow-hidden">
                <div className="bg-white rounded-xl border border-slate-200 shadow-sm flex-1 flex flex-col overflow-hidden">
                  <div className="bg-amber-600 p-3 shrink-0 flex items-center justify-between">
                    <h4 className="text-white font-bold text-sm flex items-center gap-2"><Wrench className="w-5 h-5" /> Essential Tool Requirements</h4>
                  </div>
                  <div className="flex-1 overflow-y-auto p-4 space-y-2">
                    {toolRequirementsData.map((item, idx) => {
                      const max = Math.max(...toolRequirementsData.map((d) => d.instances));
                      const width = Math.max(8, Math.round((item.instances / max) * 100));
                      return (
                        <div key={item.name} className="flex flex-col gap-1 mb-2">
                          <div className="flex justify-between text-xs font-semibold text-slate-700">
                            <span>{item.name}</span>
                            <span>{item.instances}</span>
                          </div>
                          <div className="h-4 bg-amber-100 rounded-full overflow-hidden">
                            <div className={`${idx === 0 ? 'bg-amber-700' : 'bg-amber-500'} h-full`} style={{ width: `${width}%` }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
                <div className="bg-slate-900 p-5 rounded-xl text-white shrink-0 shadow-md relative overflow-hidden">
                  <div className="absolute top-0 right-0 p-4 opacity-10">
                    <ServerCrash className="w-16 h-16 text-white" />
                  </div>
                  <div className="relative z-10">
                    <div className="flex items-center gap-2 mb-3">
                      <div className="w-2 h-2 rounded-full bg-blue-400 animate-pulse" />
                      <h5 className="font-bold text-blue-400 text-sm uppercase tracking-wider">Architectural Insight</h5>
                    </div>
                    <p className="text-base text-slate-200 leading-relaxed mb-3">
                      The landscape is heavily dominated by <span className="text-white font-bold">Machine Learning (63)</span>, <span className="text-white font-bold">NLP (53)</span>, and <span className="text-white font-bold">Generative AI (29)</span>.
                    </p>
                    <div className="p-3 bg-white/10 rounded-lg border border-white/10">
                      <p className="text-sm text-slate-200">
                        <strong className="text-sky-400">Data Synergy:</strong> Planning artefacts and historical performance data (73 instances) form the backbone, far outpacing real-time operational telemetry (8).
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      ),
      script: "To implement AI effectively, we must understand the underlying technology and requirements. Our SLR data shows that Machine Learning and NLP are the dominant technologies being researched. This directly influences our requirements: the models depend heavily on PM planning artefacts and historical performance data. Interestingly, the tool requirements show a strong need for standard tracking tools integrated with ML libraries, rather than just standalone AI assistants."
    },
    {
      id: 36,
      title: "AI Implementation Dashboard",
      visual: (
        <div className="h-full w-full p-4 bg-slate-100">
          <div className="h-full bg-white rounded-xl border border-slate-200 shadow-sm p-6 flex flex-col overflow-hidden">
            <div className="mb-4 flex items-center justify-between gap-4">
              <p className="text-lg font-medium text-slate-500">Correlating lifecycle phases, blockers, and strategic outcomes</p>
              <div className="flex gap-2 text-xs font-bold uppercase tracking-wide">
                <span className="px-3 py-1.5 bg-red-100 text-red-700 rounded">Analysis Active</span>
                <span className="px-3 py-1.5 bg-indigo-100 text-indigo-700 rounded">PM Lifecycle</span>
                <span className="px-3 py-1.5 bg-emerald-100 text-emerald-700 rounded">Impact Verified</span>
              </div>
            </div>

            <div className="flex-1 grid grid-cols-12 gap-5 overflow-hidden">
              <div className="col-span-7 flex flex-col gap-5 overflow-hidden">
                <div className="bg-white rounded-xl border border-slate-200 overflow-hidden flex-1 flex flex-col">
                  <div className="bg-indigo-600 px-4 py-3 flex items-center justify-between shrink-0">
                    <h4 className="text-white font-bold text-sm flex items-center gap-2"><Layers className="w-5 h-5" /> PM Phase Instances</h4>
                  </div>
                  <div className="p-4 space-y-3 flex-1 flex flex-col justify-center">
                    {pmPhaseData.map((item, idx) => {
                      const max = Math.max(...pmPhaseData.map((d) => d.instances));
                      const width = Math.max(8, Math.round((item.instances / max) * 100));
                      return (
                        <div key={item.name} className="grid grid-cols-[200px_1fr_60px] items-center gap-3 text-sm">
                          <span className="text-slate-700 font-semibold">{item.name}</span>
                          <div className="h-8 bg-indigo-100 rounded overflow-hidden">
                            <div className={`${idx === 0 ? 'bg-indigo-800' : 'bg-indigo-500'} h-full`} style={{ width: `${width}%` }} />
                          </div>
                          <span className="text-slate-600 font-bold text-right">{item.instances}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="bg-white rounded-xl border border-slate-200 overflow-hidden flex-1 flex flex-col">
                  <div className="bg-red-600 px-4 py-3 flex items-center justify-between shrink-0">
                    <h4 className="text-white font-bold text-sm flex items-center gap-2"><AlertTriangle className="w-5 h-5" /> Top Implementation Challenges</h4>
                  </div>
                  <div className="p-4 space-y-3 flex-1 flex flex-col justify-center">
                    {challengeData.map((item, idx) => {
                      const max = Math.max(...challengeData.map((d) => d.instances));
                      const width = Math.max(8, Math.round((item.instances / max) * 100));
                      return (
                        <div key={item.name} className="grid grid-cols-[200px_1fr_60px] items-center gap-3 text-sm">
                          <span className="text-slate-700 font-semibold">{item.name}</span>
                          <div className="h-8 bg-red-100 rounded overflow-hidden">
                            <div className={`${idx === 0 ? 'bg-red-800' : 'bg-red-500'} h-full`} style={{ width: `${width}%` }} />
                          </div>
                          <span className="text-slate-600 font-bold text-right">{item.instances}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="col-span-5 flex flex-col gap-3 overflow-hidden">
                <div className="bg-white rounded-xl border border-slate-200 shadow-sm flex flex-col overflow-hidden">
                  <div className="bg-emerald-600 p-3 shrink-0">
                    <h4 className="text-white font-bold text-sm flex items-center gap-2"><Info className="w-5 h-5" /> Strategic Business Impact</h4>
                  </div>
                  <div className="flex-1 overflow-y-auto p-4 space-y-3">
                    {impactAreas.map((area) => {
                      const Icon = area.icon;
                      return (
                        <div key={area.title} className="bg-slate-50 p-4 rounded-lg border border-slate-200">
                          <div className="flex items-center gap-4">
                            <div className="bg-white p-2 rounded-lg shadow-sm"><Icon className="w-5 h-5 text-emerald-600" /></div>
                            <div>
                              <h5 className="font-bold text-slate-800 text-sm">{area.title}</h5>
                              <p className="text-slate-600 text-xs leading-relaxed">{area.description}</p>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
                <div className="bg-slate-900 p-5 rounded-xl text-white shrink-0 shadow-md">
                  <div className="flex items-center gap-2 mb-3">
                    <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                    <h5 className="font-bold text-emerald-400 text-sm uppercase tracking-wider">Summary</h5>
                  </div>
                  <p className="text-base text-slate-200 leading-relaxed">
                    Activity is concentrated in <span className="text-white font-bold">Planning</span>, <span className="text-white font-bold">Monitoring</span> and <span className="text-white font-bold">Execution</span>. The top blocker remains <span className="text-white font-bold">Data Quality</span>, requiring strong validation and governance for successful AI adoption.
                  </p>
                </div>
              </div>
            </div>

          </div>
        </div>
      ),
      script: "This dashboard connects three layers of evidence: where AI is being applied in the PM lifecycle, what implementation blockers occur most often, and what business impact areas improve.\n\nThe phase distribution shows concentration in Planning and Monitoring & Controlling, while the most frequent blocker is Data Quality. This reinforces why governance and clean project data are non-negotiable enablers.\n\nOn the right, the impact cards summarize the expected enterprise value: time efficiency, better predictability, stronger quality and risk control, improved resource allocation, and clearer communication.\n\nThis gives us the bridge from research evidence to execution priorities before we move into the Allianz-specific prioritization view."
    },
    {
      id: 35,
      title: "AI in Project Management: 20 Use Cases",
      visual: (
        <div className="h-full w-full p-4 bg-slate-100">
          <div className="h-full bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between shrink-0">
              <p className="text-lg font-medium text-slate-500">Data requirements mapped to enterprise-ready toolchains</p>
              <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-slate-100 rounded-lg text-slate-600 font-semibold text-sm">
                <Database className="w-4 h-4" /> Data & Toolchain Matrix
              </div>
            </div>

            <div className="flex-1 p-5 grid grid-cols-4 gap-5 overflow-hidden">
              {matrixCategories.map((cat) => {
                const config = matrixCategoryConfig[cat];
                const CatIcon = config.icon;
                const items = matrixUseCases.filter((u) => u.category === cat);

                return (
                  <div key={cat} className={`flex flex-col rounded-xl border ${config.border} bg-white overflow-hidden`}>
                    <div className={`${config.headerBg} px-4 py-3 flex items-center gap-2 shrink-0`}>
                      <CatIcon className="w-5 h-5 text-white" />
                      <h4 className="text-sm font-bold text-white">{cat}</h4>
                      <span className="ml-auto bg-white/25 text-white px-2 py-0.5 rounded-full text-xs font-bold">{items.length}</span>
                    </div>
                    <div className={`flex-1 p-3 flex flex-col gap-3 overflow-y-auto ${config.bg}`}>
                      {items.map((item) => {
                        const ItemIcon = item.icon;
                        return (
                          <div key={item.id} className="bg-white rounded-lg p-3 border border-slate-200 shadow-sm">
                            <div className="flex items-start gap-3 mb-2">
                              <div className={`p-1.5 rounded ${config.bg} ${config.text} shrink-0`}>
                                <ItemIcon className="w-4 h-4" />
                              </div>
                              <h5 className="text-sm leading-snug font-bold text-slate-800">{item.title}</h5>
                            </div>
                            <div className="pl-9 flex flex-col gap-2">
                              <p className="text-xs text-slate-600 leading-snug">{item.data}</p>
                              <div className="flex flex-wrap gap-1.5">
                                {item.tools.map((tool, idx) => (
                                  <span key={idx} className={`text-[10px] px-2 py-1 rounded font-bold ${matrixToolColors[tool] || 'bg-slate-100 text-slate-700'}`}>
                                    {tool}
                                  </span>
                                ))}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="px-6 py-3 border-t border-slate-200 text-sm text-slate-500 flex justify-between bg-slate-50">
              <span>Structured AI Use-Case Portfolio for Allianz Technology</span>
              <span>20 Use Cases | 4 Categories</span>
            </div>
          </div>
        </div>
      ),
      script: "This slide gives the complete portfolio view of all 20 standardized use cases from the research, grouped into four implementation categories.\n\nFor each use case, the card shows the practical data required and the corresponding enterprise tools. This helps us move from abstract AI ideas to concrete implementation planning.\n\nThe key purpose of this matrix is prioritization and fit: it allows leadership to see which use cases are feasible with current systems, and where additional data readiness is needed before rollout.\n\nWith this full map in mind, the next slide focuses on the Top 5 priorities selected by Allianz practitioners."
    },
    {
      id: 3,
      title: "SLR Insights vs. The Allianz Reality",
      visual: (
        <div className="flex flex-col h-full w-full justify-center p-6 gap-6">
          <div className="bg-slate-50 p-6 rounded-xl border border-slate-200 shadow-sm relative overflow-hidden">
            <div className='absolute top-0 right-0 bg-slate-200 text-slate-600 text-xs font-bold px-3 py-1 rounded-bl-lg uppercase'><div className="flex gap-4"><div className="flex-1 bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden"><div className="px-4 py-3 bg-[#e6f2f7] border-b border-[#b3d7e8]"><div className="text-base font-bold text-[#003781]" data-original-text="Morning Stand-up Support | 65.5% Top-5 Selection" contenteditable="plaintext-only">Morning Stand-up Support | 65.5% Top-5 Selection</div><div className="text-lg font-bold text-slate-800" data-original-text="UC14: Drafting Meeting Minutes &amp;amp; Summaries" contenteditable="plaintext-only">UC14: Drafting Meeting Minutes &amp; Summaries</div></div><div className="p-4"><div className="flex items-center justify-between bg-white p-4 rounded-t-xl border border-slate-200 border-b-0"><div className="flex flex-col items-center text-center w-1/3"><svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" className="lucide lucide-video w-9 h-9 text-indigo-600 mb-1"><path d="m16 13 5.223 3.482a.5.5 0 0 0 .777-.416V7.87a.5.5 0 0 0-.752-.432L16 10.5"></path><rect x="2" y="6" width="14" height="12" rx="2"></rect></svg><span className="font-bold text-sm text-slate-700" data-original-text="Teams / Webex" contenteditable="plaintext-only">Teams / Webex</span></div><svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" className="lucide lucide-arrow-right w-6 h-6 text-slate-300"><path d="M5 12h14"></path><path d="m12 5 7 7-7 7"></path></svg><div className="flex flex-col items-center text-center w-1/3"><svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" className="lucide lucide-bot w-9 h-9 text-[#007AB3] mb-1"><path d="M12 8V4H8"></path><rect width="16" height="12" x="4" y="8" rx="2"></rect><path d="M2 14h2"></path><path d="M20 14h2"></path><path d="M15 13v2"></path><path d="M9 13v2"></path></svg><span className="font-bold text-sm text-[#003781]" data-original-text="Copilot / Azure OpenAI" contenteditable="plaintext-only">Copilot / Azure OpenAI</span></div><svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" className="lucide lucide-arrow-right w-6 h-6 text-slate-300"><path d="M5 12h14"></path><path d="m12 5 7 7-7 7"></path></svg><div className="flex flex-col items-center text-center w-1/3"><svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" className="lucide lucide-file-text w-9 h-9 text-sky-600 mb-1"><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"></path><path d="M14 2v4a2 2 0 0 0 2 2h4"></path><path d="M10 9H8"></path><path d="M16 13H8"></path><path d="M16 17H8"></path></svg><span className="font-bold text-sm text-slate-700" data-original-text="Confluence" contenteditable="plaintext-only">Confluence</span></div></div><div className="bg-slate-50 border border-slate-200 rounded-b-xl p-4 grid grid-cols-3 gap-x-4 gap-y-3 text-sm leading-snug text-slate-700"><div data-original-text="&lt;span className=&quot;font-bold text-slate-800&quot;&gt;Data Required:&lt;/span&gt; Audio Transcripts" contenteditable="plaintext-only"><span className="font-bold text-slate-800">Data Required:</span> Audio Transcripts</div><div data-original-text="&lt;span className=&quot;font-bold text-slate-800&quot;&gt;Tools:&lt;/span&gt; Copilot / Azure OpenAI API" contenteditable="plaintext-only"><span className="font-bold text-slate-800">Tools:</span> Copilot / Azure OpenAI API</div><div data-original-text="&lt;span className=&quot;font-bold text-slate-800&quot;&gt;Success Metrics:&lt;/span&gt; Meeting Efficiency Gain; Team Engagement Improvement" contenteditable="plaintext-only"><span className="font-bold text-slate-800">Success Metrics:</span> Team Engagement Improvement</div><div data-original-text="&lt;span className=&quot;font-bold text-slate-800&quot;&gt;Challenge:&lt;/span&gt; Privacy &amp;amp; Loss of Context" contenteditable="plaintext-only"><span className="font-bold text-slate-800">Challenge:</span> Privacy &amp; Loss of Context</div><div data-original-text="&lt;span className=&quot;font-bold text-slate-800&quot;&gt;Mitigation:&lt;/span&gt; Secure Tenant + Human-in-loop review" contenteditable="plaintext-only"><span className="font-bold text-slate-800">Mitigation:</span> Secure Tenant + Human-in-loop review</div></div></div></div><div className="w-[14%] min-w-[120px] rounded-lg border border-slate-200 bg-white overflow-hidden relative group cursor-zoom-in"><img src="/ppt-assets/Thumbnails/UC14.png" alt="UC14 - Drafting Meeting Minutes and Summaries" className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105" /><div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors duration-300 flex items-center justify-center"><svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" className="lucide lucide-zoom-in w-8 h-8 text-white opacity-0 group-hover:opacity-100 transition-opacity duration-300"><circle cx="11" cy="11" r="8"></circle><line x1="21" x2="16.65" y1="21" y2="16.65"></line><line x1="11" x2="11" y1="8" y2="14"></line><line x1="8" x2="14" y1="11" y2="11"></line></svg></div></div></div><div className="flex gap-4"><div className="flex-1 bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden"><div className="px-4 py-3 bg-[#e6f2f7] border-b border-[#b3d7e8]"><div className="text-base font-bold text-[#003781]" data-original-text="Mid-Morning Knowledge Support | 51.7% Top-5 Selection" contenteditable="plaintext-only">Mid-Morning Knowledge Support | 51.7% Top-5 Selection</div><div className="text-lg font-bold text-slate-800" data-original-text="UC02: AI PM Assistant &amp;amp; Knowledge Retrieval" contenteditable="plaintext-only">UC02: AI PM Assistant &amp; Knowledge Retrieval</div></div><div className="p-4"><div className="flex items-center justify-between bg-white p-4 rounded-t-xl border border-slate-200 border-b-0"><div className="flex flex-col items-center text-center w-1/3"><svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" className="lucide lucide-database w-9 h-9 text-slate-500 mb-1"><ellipse cx="12" cy="5" rx="9" ry="3"></ellipse><path d="M3 5V19A9 3 0 0 0 21 19V5"></path><path d="M3 12A9 3 0 0 0 21 12"></path></svg><span className="font-bold text-sm text-slate-700" data-original-text="SharePoint / Wiki" contenteditable="plaintext-only">SharePoint / Wiki</span></div><svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" className="lucide lucide-arrow-right w-6 h-6 text-slate-300"><path d="M5 12h14"></path><path d="m12 5 7 7-7 7"></path></svg><div className="flex flex-col items-center text-center w-1/3"><svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" className="lucide lucide-search w-9 h-9 text-[#007AB3] mb-1"><circle cx="11" cy="11" r="8"></circle><path d="m21 21-4.3-4.3"></path></svg><span className="font-bold text-sm text-[#003781]" data-original-text="Azure OpenAI + Vector DB" contenteditable="plaintext-only">Azure OpenAI + Vector DB</span></div><svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" className="lucide lucide-arrow-right w-6 h-6 text-slate-300"><path d="M5 12h14"></path><path d="m12 5 7 7-7 7"></path></svg><div className="flex flex-col items-center text-center w-1/3"><svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" className="lucide lucide-message-square w-9 h-9 text-emerald-600 mb-1"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path></svg><span className="font-bold text-sm text-slate-700" data-original-text="Chat Interface" contenteditable="plaintext-only">Chat Interface</span></div></div><div className="bg-slate-50 border border-slate-200 rounded-b-xl p-4 grid grid-cols-3 gap-x-4 gap-y-3 text-sm leading-snug text-slate-700"><div data-original-text="&lt;span className=&quot;font-bold text-slate-800&quot;&gt;Data Required:&lt;/span&gt; Project Docs / Lessons Learned" contenteditable="plaintext-only"><span className="font-bold text-slate-800">Data Required:</span> Project Docs / Lessons Learned</div><div data-original-text="&lt;span className=&quot;font-bold text-slate-800&quot;&gt;Tools:&lt;/span&gt; Vector DB / RAG Architecture / MCP" contenteditable="plaintext-only"><span className="font-bold text-slate-800">Tools:</span> Vector DB / RAG Architecture / MCP</div><div></div><div data-original-text="&lt;span className=&quot;font-bold text-slate-800&quot;&gt;Challenge:&lt;/span&gt; AI Hallucinations &amp;amp; Data Privacy" contenteditable="plaintext-only"><span className="font-bold text-slate-800">Challenge:</span> AI Hallucinations &amp; Data Privacy</div><div data-original-text="&lt;span className=&quot;font-bold text-slate-800&quot;&gt;Mitigation:&lt;/span&gt; Forced Citations + Role-Based Access" contenteditable="plaintext-only"><span className="font-bold text-slate-800">Mitigation:</span> Forced Citations + Role-Based Access</div></div></div></div><div className="w-[14%] min-w-[120px] rounded-lg border border-slate-200 bg-white overflow-hidden relative group cursor-zoom-in"><img src="/ppt-assets/Thumbnails/UC02.png" alt="UC02 - AI PM Assistant and Knowledge Retrieval" className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105" /><div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors duration-300 flex items-center justify-center"><svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" className="lucide lucide-zoom-in w-8 h-8 text-white opacity-0 group-hover:opacity-100 transition-opacity duration-300"><circle cx="11" cy="11" r="8"></circle><line x1="21" x2="16.65" y1="21" y2="16.65"></line><line x1="11" x2="11" y1="8" y2="14"></line><line x1="8" x2="14" y1="11" y2="11"></line></svg></div></div></div><div className="flex gap-4"><div className="flex-1 bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden"><div className="px-4 py-3 bg-[#e6f2f7] border-b border-[#b3d7e8]"><div className="text-base font-bold text-[#003781]" data-original-text="Midday Coordination Support | 48.3% Top-5 Selection" contenteditable="plaintext-only">Midday Coordination Support | 48.3% Top-5 Selection</div><div className="text-lg font-bold text-slate-800" data-original-text="UC07: Automating Routine Workflows" contenteditable="plaintext-only">UC07: Automating Routine Workflows</div></div><div className="p-4"><div className="flex items-center justify-between bg-white p-4 rounded-t-xl border border-slate-200 border-b-0"><div className="flex flex-col items-center text-center w-1/3"><svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" className="lucide lucide-trello w-9 h-9 text-blue-500 mb-1"><rect width="18" height="18" x="3" y="3" rx="2" ry="2"></rect><rect width="3" height="9" x="7" y="7"></rect><rect width="3" height="5" x="14" y="7"></rect></svg><span className="font-bold text-sm text-slate-700" data-original-text="Jira" contenteditable="plaintext-only">Jira</span></div><svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" className="lucide lucide-arrow-right w-6 h-6 text-slate-300"><path d="M5 12h14"></path><path d="m12 5 7 7-7 7"></path></svg><div className="flex flex-col items-center text-center w-1/3"><svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" className="lucide lucide-zap w-9 h-9 text-[#007AB3] mb-1"><path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z"></path></svg><span className="font-bold text-sm text-[#003781]" data-original-text="Power Automate + AI" contenteditable="plaintext-only">Power Automate + AI</span></div><svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" className="lucide lucide-arrow-right w-6 h-6 text-slate-300"><path d="M5 12h14"></path><path d="m12 5 7 7-7 7"></path></svg><div className="flex flex-col items-center text-center w-1/3"><svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" className="lucide lucide-message-square w-9 h-9 text-indigo-500 mb-1"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path></svg><span className="font-bold text-sm text-slate-700" data-original-text="Teams / Jira Subtasks" contenteditable="plaintext-only">Teams / Jira Subtasks</span></div></div><div className="bg-slate-50 border border-slate-200 rounded-b-xl p-4 grid grid-cols-3 gap-x-4 gap-y-3 text-sm leading-snug text-slate-700"><div data-original-text="&lt;span className=&quot;font-bold text-slate-800&quot;&gt;Data Required:&lt;/span&gt; Jira Status Triggers &amp;amp; Logs" contenteditable="plaintext-only"><span className="font-bold text-slate-800">Data Required:</span> Jira Status Triggers &amp; Logs</div><div data-original-text="&lt;span className=&quot;font-bold text-slate-800&quot;&gt;Tools:&lt;/span&gt; Power Automate + Azure OpenAI" contenteditable="plaintext-only"><span className="font-bold text-slate-800">Tools:</span> Power Automate + Azure OpenAI</div><div data-original-text="&lt;span className=&quot;font-bold text-slate-800&quot;&gt;Success Metrics:&lt;/span&gt; Task Automation Rate; Administrative Time Saved" contenteditable="plaintext-only"><span className="font-bold text-slate-800">Success Metrics:</span> Task Automation Rate; Administrative Time Saved</div><div data-original-text="&lt;span className=&quot;font-bold text-slate-800&quot;&gt;Challenge:&lt;/span&gt; Integration Complexity &amp;amp; Rigid Rules" contenteditable="plaintext-only"><span className="font-bold text-slate-800">Challenge:</span> Integration Complexity &amp; Rigid Rules</div><div data-original-text="&lt;span className=&quot;font-bold text-slate-800&quot;&gt;Mitigation:&lt;/span&gt; API Wrappers + Automated Approval Gates" contenteditable="plaintext-only"><span className="font-bold text-slate-800">Mitigation:</span> API Wrappers + Automated Approval Gates</div></div></div></div><div className="w-[14%] min-w-[120px] rounded-lg border border-slate-200 bg-white overflow-hidden relative group cursor-zoom-in"><img src="/ppt-assets/Thumbnails/UC07.png" alt="UC07 - Automating Routine Workflows" className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105" /><div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors duration-300 flex items-center justify-center"><svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" className="lucide lucide-zoom-in w-8 h-8 text-white opacity-0 group-hover:opacity-100 transition-opacity duration-300"><circle cx="11" cy="11" r="8"></circle><line x1="21" x2="16.65" y1="21" y2="16.65"></line><line x1="11" x2="11" y1="8" y2="14"></line><line x1="8" x2="14" y1="11" y2="11"></line></svg></div></div></div><div className="flex gap-4"><div className="flex-1 bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden"><div className="px-4 py-3 bg-[#e6f2f7] border-b border-[#b3d7e8]"><div className="text-base font-bold text-[#003781]" data-original-text="End-of-Day Reporting Support | 48.3% Top-5 Selection (Highest Mean Value)" contenteditable="plaintext-only">End-of-Day Reporting Support | 48.3% Top-5 Selection (Highest Mean Value)</div><div className="text-lg font-bold text-slate-800" data-original-text="UC12: Automated Status Reports" contenteditable="plaintext-only">UC12: Automated Status Reports</div></div><div className="p-4"><div className="flex items-center justify-between bg-white p-4 rounded-t-xl border border-slate-200 border-b-0"><div className="flex flex-col items-center text-center w-1/3"><svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" className="lucide lucide-trello w-9 h-9 text-blue-500 mb-1"><rect width="18" height="18" x="3" y="3" rx="2" ry="2"></rect><rect width="3" height="9" x="7" y="7"></rect><rect width="3" height="5" x="14" y="7"></rect></svg><span className="font-bold text-sm text-slate-700" data-original-text="Live Jira Data" contenteditable="plaintext-only">Live Jira Data</span></div><svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" className="lucide lucide-arrow-right w-6 h-6 text-slate-300"><path d="M5 12h14"></path><path d="m12 5 7 7-7 7"></path></svg><div className="flex flex-col items-center text-center w-1/3"><svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" className="lucide lucide-layout-dashboard w-9 h-9 text-[#007AB3] mb-1"><rect width="7" height="9" x="3" y="3" rx="1"></rect><rect width="7" height="5" x="14" y="3" rx="1"></rect><rect width="7" height="9" x="14" y="12" rx="1"></rect><rect width="7" height="5" x="3" y="16" rx="1"></rect></svg><span className="font-bold text-sm text-[#003781]" data-original-text="GenAI Lab Agent / MCP" contenteditable="plaintext-only">GenAI Lab Agent / MCP</span></div><svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" className="lucide lucide-arrow-right w-6 h-6 text-slate-300"><path d="M5 12h14"></path><path d="m12 5 7 7-7 7"></path></svg><div className="flex flex-col items-center text-center w-1/3"><svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" className="lucide lucide-file-text w-9 h-9 text-slate-700 mb-1"><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"></path><path d="M14 2v4a2 2 0 0 0 2 2h4"></path><path d="M10 9H8"></path><path d="M16 13H8"></path><path d="M16 17H8"></path></svg><span className="font-bold text-sm text-slate-700" data-original-text="Draft Document" contenteditable="plaintext-only">Draft Document</span></div></div><div className="bg-slate-50 border border-slate-200 rounded-b-xl p-4 grid grid-cols-3 gap-x-4 gap-y-3 text-sm leading-snug text-slate-700"><div data-original-text="&lt;span className=&quot;font-bold text-slate-800&quot;&gt;Data Required:&lt;/span&gt; Sprint Metrics, Issue Logs" contenteditable="plaintext-only"><span className="font-bold text-slate-800">Data Required:</span> Sprint Metrics, Issue Logs</div><div data-original-text="&lt;span className=&quot;font-bold text-slate-800&quot;&gt;Tools:&lt;/span&gt; GenAI Lab Agent / Model Context Protocol" contenteditable="plaintext-only"><span className="font-bold text-slate-800">Tools:</span> GenAI Lab Agent / Model Context Protocol</div><div data-original-text="&lt;span className=&quot;font-bold text-slate-800&quot;&gt;Success Metrics:&lt;/span&gt; Reporting Time Reduction; Decision-Making Speed" contenteditable="plaintext-only"><span className="font-bold text-slate-800">Success Metrics:</span> Reporting Time Reduction; Decision-Making Speed</div><div data-original-text="&lt;span className=&quot;font-bold text-slate-800&quot;&gt;Challenge:&lt;/span&gt; Stakeholder Trust in Automated Metrics" contenteditable="plaintext-only"><span className="font-bold text-slate-800">Challenge:</span> Stakeholder Trust in Automated Metrics</div><div data-original-text="&lt;span className=&quot;font-bold text-slate-800&quot;&gt;Mitigation:&lt;/span&gt; Drill-down Source Links + Mandatory PM Review" contenteditable="plaintext-only"><span className="font-bold text-slate-800">Mitigation:</span> Drill-down Source Links + Mandatory PM Review</div></div></div></div><div className="w-[14%] min-w-[120px] rounded-lg border border-slate-200 bg-white overflow-hidden relative group cursor-zoom-in"><img src="/ppt-assets/Thumbnails/UC12.jpg" alt="UC12 - Automated Status Reports" className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105" /><div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors duration-300 flex items-center justify-center"><svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" className="lucide lucide-zoom-in w-8 h-8 text-white opacity-0 group-hover:opacity-100 transition-opacity duration-300"><circle cx="11" cy="11" r="8"></circle><line x1="21" x2="16.65" y1="21" y2="16.65"></line><line x1="11" x2="11" y1="8" y2="14"></line><line x1="8" x2="14" y1="11" y2="11"></line></svg></div></div></div><div className="flex gap-4"><div className="flex-1 bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden"><div className="px-4 py-3 bg-[#e6f2f7] border-b border-[#b3d7e8]"><div className="text-base font-bold text-[#003781]" data-original-text="Proactive Risk Monitoring Support | 41.4% Top-5 Selection" contenteditable="plaintext-only">Proactive Risk Monitoring Support | 41.4% Top-5 Selection</div><div className="text-lg font-bold text-slate-800" data-original-text="UC04: Forecasting Timeline Delays" contenteditable="plaintext-only">UC04: Forecasting Timeline Delays</div></div><div className="p-4"><div className="flex items-center justify-between bg-white p-4 rounded-t-xl border border-slate-200 border-b-0"><div className="flex flex-col items-center text-center w-1/3"><svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" className="lucide lucide-trello w-9 h-9 text-blue-500 mb-1"><rect width="18" height="18" x="3" y="3" rx="2" ry="2"></rect><rect width="3" height="9" x="7" y="7"></rect><rect width="3" height="5" x="14" y="7"></rect></svg><span className="font-bold text-sm text-slate-700" data-original-text="Jira Actuals" contenteditable="plaintext-only">Jira Actuals</span></div><svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" className="lucide lucide-arrow-right w-6 h-6 text-slate-300"><path d="M5 12h14"></path><path d="m12 5 7 7-7 7"></path></svg><div className="flex flex-col items-center text-center w-1/3"><svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" className="lucide lucide-brain-circuit w-9 h-9 text-[#007AB3] mb-1"><path d="M12 5a3 3 0 1 0-5.997.125 4 4 0 0 0-2.526 5.77 4 4 0 0 0 .556 6.588A4 4 0 1 0 12 18Z"></path><path d="M9 13a4.5 4.5 0 0 0 3-4"></path><path d="M6.003 5.125A3 3 0 0 0 6.401 6.5"></path><path d="M3.477 10.896a4 4 0 0 1 .585-.396"></path><path d="M6 18a4 4 0 0 1-1.967-.516"></path><path d="M12 13h4"></path><path d="M12 18h6a2 2 0 0 1 2 2v1"></path><path d="M12 8h8"></path><path d="M16 8V5a2 2 0 0 1 2-2"></path><circle cx="16" cy="13" r=".5"></circle><circle cx="18" cy="3" r=".5"></circle><circle cx="20" cy="21" r=".5"></circle><circle cx="20" cy="8" r=".5"></circle></svg><span className="font-bold text-xs text-[#003781]" data-original-text="Azure ML Studio" contenteditable="plaintext-only">Azure ML Studio</span></div><svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" className="lucide lucide-arrow-right w-6 h-6 text-slate-300"><path d="M5 12h14"></path><path d="m12 5 7 7-7 7"></path></svg><div className="flex flex-col items-center text-center w-1/3"><svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" className="lucide lucide-triangle-alert w-9 h-9 text-amber-500 mb-1"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"></path><path d="M12 9v4"></path><path d="M12 17h.01"></path></svg><span className="font-bold text-sm text-slate-700" data-original-text="Power BI Radar" contenteditable="plaintext-only">Power BI Radar</span></div></div><div className="bg-slate-50 border border-slate-200 rounded-b-xl p-4 grid grid-cols-3 gap-x-4 gap-y-3 text-sm leading-snug text-slate-700"><div data-original-text="&lt;span className=&quot;font-bold text-slate-800&quot;&gt;Data Required:&lt;/span&gt; Jira Planned vs Actuals, Velocity" contenteditable="plaintext-only"><span className="font-bold text-slate-800">Data Required:</span> Jira Planned vs Actuals, Velocity</div><div data-original-text="&lt;span className=&quot;font-bold text-slate-800&quot;&gt;Tools:&lt;/span&gt; Azure ML / Scikit-learn / Power BI" contenteditable="plaintext-only"><span className="font-bold text-slate-800">Tools:</span> Azure ML / Scikit-learn / Power BI</div><div data-original-text="&lt;span className=&quot;font-bold text-slate-800&quot;&gt;Success Metrics:&lt;/span&gt; Forecast Accuracy Improvement; Early Warning Effectiveness" contenteditable="plaintext-only"><span className="font-bold text-slate-800">Success Metrics:</span> Forecast Accuracy Improvement; Early Warning Effectiveness</div><div data-original-text="&lt;span className=&quot;font-bold text-slate-800&quot;&gt;Challenge:&lt;/span&gt; Data Incompleteness &amp;amp; Black Box Trust" contenteditable="plaintext-only"><span className="font-bold text-slate-800">Challenge:</span> Data Incompleteness &amp; Black Box Trust</div><div data-original-text="&lt;span className=&quot;font-bold text-slate-800&quot;&gt;Mitigation:&lt;/span&gt; Strict Jira Hygiene + XAI (SHAP values)" contenteditable="plaintext-only"><span className="font-bold text-slate-800">Mitigation:</span> Strict Jira Hygiene + XAI (SHAP values)</div></div></div></div><div className="w-[14%] min-w-[120px] rounded-lg border border-slate-200 bg-white overflow-hidden relative group cursor-zoom-in"><img src="/ppt-assets/Thumbnails/UC04.png" alt="UC04 - Forecasting Timeline Delays" className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105" /><div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors duration-300 flex items-center justify-center"><svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" className="lucide lucide-zoom-in w-8 h-8 text-white opacity-0 group-hover:opacity-100 transition-opacity duration-300"><circle cx="11" cy="11" r="8"></circle><line x1="21" x2="16.65" y1="21" y2="16.65"></line><line x1="11" x2="11" y1="8" y2="14"></line><line x1="8" x2="14" y1="11" y2="11"></line></svg></div></div></div></div>
            <div className="flex items-center gap-4 mb-3">
              <div className="p-3 bg-white rounded-lg border border-slate-200"><BarChart3 className="w-8 h-8 text-slate-500" /></div>
              <div>
                <h3 className="text-xl font-bold text-slate-700">Focus: Planning & Monitoring</h3>
                <p className="text-slate-500 font-medium">Complex Effort Estimation & Algorithmic Cost Forecasting</p>
              </div>
            </div>
            <p className="text-slate-600 ml-16 mt-2 border-l-2 border-slate-300 pl-4">The literature is heavily concentrated on complex predictive machine learning models that require large historical datasets.</p>
          </div>

          <div className="flex justify-center -my-2 z-10"><ArrowDown className="w-8 h-8 text-[#007AB3] bg-white rounded-full" /></div>

          <div className="bg-[#f0f7fb] p-6 rounded-xl border-2 border-[#007AB3] shadow-md relative overflow-hidden">
            <div className="absolute top-0 right-0 bg-[#007AB3] text-white text-xs font-bold px-3 py-1 rounded-bl-lg uppercase">Allianz Priorities</div>
            <div className="flex items-center gap-4 mb-3">
              <div className="p-3 bg-white rounded-lg shadow-sm border border-[#b3d7e8]"><CheckCircle2 className="w-8 h-8 text-[#003781]" /></div>
              <div>
                <h3 className="text-xl font-bold text-[#003781]">Focus: Execution & Daily Assistance</h3>
                <p className="text-[#007AB3] font-bold">Immediate Administrative Relief</p>
              </div>
            </div>
            <p className="text-slate-700 ml-16 mt-2 border-l-2 border-[#007AB3] pl-4">Our PMs actively preferred generative tools that reduce their daily coordination and reporting overhead.</p>
          </div>
        </div>
      ),
      script: "Before looking at what we chose to build, let's look at what the global research focuses on. My Systematic Literature Review revealed that academia heavily targets the Planning and Monitoring & Controlling phases of project management. The literature is dominated by complex Machine Learning models built for effort estimation and algorithmic cost forecasting.\n\nBut the results of our internal survey were surprising, and they perfectly highlight that Contextual Implementation Gap. While the literature focused heavily on complex estimation, practitioners at Allianz prioritized Execution and day-to-day task-assisting use cases.\n\nIn the context of Allianz Technology, according to our survey findings, our PMs want tools that reduce immediate coordination and reporting overhead. To show you what this actually means, let's look at how our Top 5 prioritized use cases can transform what a hectic day looks like for project managers—specifically applying this to the FIFRO project I worked with for my thesis."
    },
    {
      id: 4,
      title: "A Day in the Life: AI-Transformed PM Workflow",
      visual: (
        <div className="relative h-full w-full p-4 flex flex-col bg-slate-100">
          <div className="relative flex-1 overflow-hidden flex flex-col">
            <div id="slide-scroll-container" className="flex-1 overflow-y-auto pr-2 space-y-4 pb-12">
              <div className="flex gap-4">
                <div className="flex-1 bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden">
                  <div className="px-4 py-3 bg-[#e6f2f7] border-b border-[#b3d7e8]">
                    <div className="text-base font-bold text-[#003781]">Morning Stand-up Support | 65.5% Top-5 Selection</div>
                    <div className="text-lg font-bold text-slate-800">UC14: Drafting Meeting Minutes & Summaries</div>
                  </div>
                  <div className="p-4">
                    <div className="flex items-center justify-between bg-white p-4 rounded-t-xl border border-slate-200 border-b-0">
                      <div className="flex flex-col items-center text-center w-1/3"><Video className="w-9 h-9 text-indigo-600 mb-1" /><span className="font-bold text-sm text-slate-700">Teams / Webex</span></div>
                      <ArrowRight className="w-6 h-6 text-slate-300" />
                      <div className="flex flex-col items-center text-center w-1/3"><Bot className="w-9 h-9 text-[#007AB3] mb-1" /><span className="font-bold text-sm text-[#003781]">Copilot / Azure OpenAI</span></div>
                      <ArrowRight className="w-6 h-6 text-slate-300" />
                      <div className="flex flex-col items-center text-center w-1/3"><FileText className="w-9 h-9 text-sky-600 mb-1" /><span className="font-bold text-sm text-slate-700">Confluence</span></div>
                    </div>
                    <div className="bg-slate-50 border border-slate-200 rounded-b-xl p-4 grid grid-cols-3 gap-x-4 gap-y-3 text-sm leading-snug text-slate-700">
                      <div><span className="font-bold text-slate-800">Data Required:</span> Audio Transcripts</div>
                      <div><span className="font-bold text-slate-800">Tools:</span> Copilot / Azure OpenAI API</div>
                      <div><span className="font-bold text-slate-800">Success Metrics:</span> Meeting Efficiency Gain; Team Engagement Improvement</div>
                      <div><span className="font-bold text-slate-800">Challenge:</span> Privacy & Loss of Context</div>
                      <div><span className="font-bold text-slate-800">Mitigation:</span> Secure Tenant + Human-in-loop review</div>
                    </div>
                  </div>
                </div>
                <div className="w-[14%] min-w-[120px] rounded-lg border border-slate-200 bg-white overflow-hidden relative group cursor-zoom-in" onClick={() => setExpandedImage({ src: "/ppt-assets/UC14.png", alt: "UC14 - Drafting Meeting Minutes and Summaries" })}>
                  <img
                    src="/ppt-assets/Thumbnails/UC14.png"
                    alt="UC14 - Drafting Meeting Minutes and Summaries"
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors duration-300 flex items-center justify-center">
                    <ZoomIn className="w-8 h-8 text-white opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                  </div>
                </div>
              </div>

              <div className="flex gap-4">
                <div className="flex-1 bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden">
                  <div className="px-4 py-3 bg-[#e6f2f7] border-b border-[#b3d7e8]">
                    <div className="text-base font-bold text-[#003781]">Mid-Morning Knowledge Support | 51.7% Top-5 Selection</div>
                    <div className="text-lg font-bold text-slate-800">UC02: AI PM Assistant & Knowledge Retrieval</div>
                  </div>
                  <div className="p-4">
                    <div className="flex items-center justify-between bg-white p-4 rounded-t-xl border border-slate-200 border-b-0">
                      <div className="flex flex-col items-center text-center w-1/3"><Database className="w-9 h-9 text-slate-500 mb-1" /><span className="font-bold text-sm text-slate-700">SharePoint / Wiki</span></div>
                      <ArrowRight className="w-6 h-6 text-slate-300" />
                      <div className="flex flex-col items-center text-center w-1/3"><Search className="w-9 h-9 text-[#007AB3] mb-1" /><span className="font-bold text-sm text-[#003781]">Azure OpenAI + Vector DB</span></div>
                      <ArrowRight className="w-6 h-6 text-slate-300" />
                      <div className="flex flex-col items-center text-center w-1/3"><MessageSquare className="w-9 h-9 text-emerald-600 mb-1" /><span className="font-bold text-sm text-slate-700">Chat Interface</span></div>
                    </div>
                    <div className="bg-slate-50 border border-slate-200 rounded-b-xl p-4 grid grid-cols-3 gap-x-4 gap-y-3 text-sm leading-snug text-slate-700">
                      <div><span className="font-bold text-slate-800">Data Required:</span> Project Docs / Lessons Learned</div>
                      <div><span className="font-bold text-slate-800">Tools:</span> Vector DB / RAG Architecture / MCP</div>
                      <div></div>
                      <div><span className="font-bold text-slate-800">Challenge:</span> AI Hallucinations & Data Privacy</div>
                      <div><span className="font-bold text-slate-800">Mitigation:</span> Forced Citations + Role-Based Access</div>
                    </div>
                  </div>
                </div>
                <div className="w-[14%] min-w-[120px] rounded-lg border border-slate-200 bg-white overflow-hidden relative group cursor-zoom-in" onClick={() => setExpandedImage({ src: "/ppt-assets/UC02.png", alt: "UC02 - AI PM Assistant and Knowledge Retrieval" })}>
                  <img
                    src="/ppt-assets/Thumbnails/UC02.png"
                    alt="UC02 - AI PM Assistant and Knowledge Retrieval"
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors duration-300 flex items-center justify-center">
                    <ZoomIn className="w-8 h-8 text-white opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                  </div>
                </div>
              </div>

              <div className="flex gap-4">
                <div className="flex-1 bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden">
                  <div className="px-4 py-3 bg-[#e6f2f7] border-b border-[#b3d7e8]">
                    <div className="text-base font-bold text-[#003781]">Midday Coordination Support | 48.3% Top-5 Selection</div>
                    <div className="text-lg font-bold text-slate-800">UC07: Automating Routine Workflows</div>
                  </div>
                  <div className="p-4">
                    <div className="flex items-center justify-between bg-white p-4 rounded-t-xl border border-slate-200 border-b-0">
                      <div className="flex flex-col items-center text-center w-1/3"><Trello className="w-9 h-9 text-blue-500 mb-1" /><span className="font-bold text-sm text-slate-700">Jira</span></div>
                      <ArrowRight className="w-6 h-6 text-slate-300" />
                      <div className="flex flex-col items-center text-center w-1/3"><Zap className="w-9 h-9 text-[#007AB3] mb-1" /><span className="font-bold text-sm text-[#003781]">Power Automate + AI</span></div>
                      <ArrowRight className="w-6 h-6 text-slate-300" />
                      <div className="flex flex-col items-center text-center w-1/3"><MessageSquare className="w-9 h-9 text-indigo-500 mb-1" /><span className="font-bold text-sm text-slate-700">Teams / Jira Subtasks</span></div>
                    </div>
                    <div className="bg-slate-50 border border-slate-200 rounded-b-xl p-4 grid grid-cols-3 gap-x-4 gap-y-3 text-sm leading-snug text-slate-700">
                      <div><span className="font-bold text-slate-800">Data Required:</span> Jira Status Triggers & Logs</div>
                      <div><span className="font-bold text-slate-800">Tools:</span> Power Automate + Azure OpenAI</div>
                      <div><span className="font-bold text-slate-800">Success Metrics:</span> Task Automation Rate; Administrative Time Saved</div>
                      <div><span className="font-bold text-slate-800">Challenge:</span> Integration Complexity & Rigid Rules</div>
                      <div><span className="font-bold text-slate-800">Mitigation:</span> API Wrappers + Automated Approval Gates</div>
                    </div>
                  </div>
                </div>
                <div className="w-[14%] min-w-[120px] rounded-lg border border-slate-200 bg-white overflow-hidden relative group cursor-zoom-in" onClick={() => setExpandedImage({ src: "/ppt-assets/UC07.png", alt: "UC07 - Automating Routine Workflows" })}>
                  <img
                    src="/ppt-assets/Thumbnails/UC07.png"
                    alt="UC07 - Automating Routine Workflows"
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors duration-300 flex items-center justify-center">
                    <ZoomIn className="w-8 h-8 text-white opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                  </div>
                </div>
              </div>

              <div className="flex gap-4">
                <div className="flex-1 bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden">
                  <div className="px-4 py-3 bg-[#e6f2f7] border-b border-[#b3d7e8]">
                    <div className="text-base font-bold text-[#003781]">End-of-Day Reporting Support | 48.3% Top-5 Selection (Highest Mean Value)</div>
                    <div className="text-lg font-bold text-slate-800">UC12: Automated Status Reports</div>
                  </div>
                  <div className="p-4">
                    <div className="flex items-center justify-between bg-white p-4 rounded-t-xl border border-slate-200 border-b-0">
                      <div className="flex flex-col items-center text-center w-1/3"><Trello className="w-9 h-9 text-blue-500 mb-1" /><span className="font-bold text-sm text-slate-700">Live Jira Data</span></div>
                      <ArrowRight className="w-6 h-6 text-slate-300" />
                      <div className="flex flex-col items-center text-center w-1/3"><LayoutDashboard className="w-9 h-9 text-[#007AB3] mb-1" /><span className="font-bold text-sm text-[#003781]">GenAI Lab Agent / MCP</span></div>
                      <ArrowRight className="w-6 h-6 text-slate-300" />
                      <div className="flex flex-col items-center text-center w-1/3"><FileText className="w-9 h-9 text-slate-700 mb-1" /><span className="font-bold text-sm text-slate-700">Draft Document</span></div>
                    </div>
                    <div className="bg-slate-50 border border-slate-200 rounded-b-xl p-4 grid grid-cols-3 gap-x-4 gap-y-3 text-sm leading-snug text-slate-700">
                      <div><span className="font-bold text-slate-800">Data Required:</span> Sprint Metrics, Issue Logs</div>
                      <div><span className="font-bold text-slate-800">Tools:</span> GenAI Lab Agent / Model Context Protocol</div>
                      <div><span className="font-bold text-slate-800">Success Metrics:</span> Reporting Time Reduction; Decision-Making Speed</div>
                      <div><span className="font-bold text-slate-800">Challenge:</span> Stakeholder Trust in Automated Metrics</div>
                      <div><span className="font-bold text-slate-800">Mitigation:</span> Drill-down Source Links + Mandatory PM Review</div>
                    </div>
                  </div>
                </div>
                <div className="w-[14%] min-w-[120px] rounded-lg border border-slate-200 bg-white overflow-hidden relative group cursor-zoom-in" onClick={() => setExpandedImage({ src: "/ppt-assets/UC12.jpg", alt: "UC12 - Automated Status Reports" })}>
                  <img
                    src="/ppt-assets/Thumbnails/UC12.jpg"
                    alt="UC12 - Automated Status Reports"
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors duration-300 flex items-center justify-center">
                    <ZoomIn className="w-8 h-8 text-white opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                  </div>
                </div>
              </div>

              <div className="flex gap-4">
                <div className="flex-1 bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden">
                  <div className="px-4 py-3 bg-[#e6f2f7] border-b border-[#b3d7e8]">
                    <div className="text-base font-bold text-[#003781]">Proactive Risk Monitoring Support | 41.4% Top-5 Selection</div>
                    <div className="text-lg font-bold text-slate-800">UC04: Forecasting Timeline Delays</div>
                  </div>
                  <div className="p-4">
                    <div className="flex items-center justify-between bg-white p-4 rounded-t-xl border border-slate-200 border-b-0">
                      <div className="flex flex-col items-center text-center w-1/3"><Trello className="w-9 h-9 text-blue-500 mb-1" /><span className="font-bold text-sm text-slate-700">Jira Actuals</span></div>
                      <ArrowRight className="w-6 h-6 text-slate-300" />
                      <div className="flex flex-col items-center text-center w-1/3"><BrainCircuit className="w-9 h-9 text-[#007AB3] mb-1" /><span className="font-bold text-xs text-[#003781]">Azure ML Studio</span></div>
                      <ArrowRight className="w-6 h-6 text-slate-300" />
                      <div className="flex flex-col items-center text-center w-1/3"><AlertTriangle className="w-9 h-9 text-amber-500 mb-1" /><span className="font-bold text-sm text-slate-700">Power BI Radar</span></div>
                    </div>
                    <div className="bg-slate-50 border border-slate-200 rounded-b-xl p-4 grid grid-cols-3 gap-x-4 gap-y-3 text-sm leading-snug text-slate-700">
                      <div><span className="font-bold text-slate-800">Data Required:</span> Jira Planned vs Actuals, Velocity</div>
                      <div><span className="font-bold text-slate-800">Tools:</span> Azure ML / Scikit-learn / Power BI</div>
                      <div><span className="font-bold text-slate-800">Success Metrics:</span> Forecast Accuracy Improvement; Early Warning Effectiveness</div>
                      <div><span className="font-bold text-slate-800">Challenge:</span> Data Incompleteness & Black Box Trust</div>
                      <div><span className="font-bold text-slate-800">Mitigation:</span> Strict Jira Hygiene + XAI (SHAP values)</div>
                    </div>
                  </div>
                </div>
                <div className="w-[14%] min-w-[120px] rounded-lg border border-slate-200 bg-white overflow-hidden relative group cursor-zoom-in" onClick={() => setExpandedImage({ src: "/ppt-assets/UC04.png", alt: "UC04 - Forecasting Timeline Delays" })}>
                  <img
                    src="/ppt-assets/Thumbnails/UC04.png"
                    alt="UC04 - Forecasting Timeline Delays"
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors duration-300 flex items-center justify-center">
                    <ZoomIn className="w-8 h-8 text-white opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                  </div>
                </div>
              </div>
            </div>
          </div>
          {/* Static Footer */}
          <div className="text-[9px] text-slate-500 text-right mt-2 shrink-0">Image source: Gemini</div>
        </div>
      ),
      script: "Instead of presenting these as isolated features, narrate this slide as a Project Manager's daily workflow and where AI support appears during the day.\n\nStart of day: UC14, Drafting Meeting Minutes and Summaries (65.5%). During stand-ups and sync meetings, Teams or Webex transcripts are summarized by Copilot or Azure OpenAI, and action points are pushed to Confluence. This reduces note-taking overhead and prevents missed follow-ups.\n\nMid-morning: UC02, AI PM Assistant and Knowledge Retrieval (51.7%). When the PM needs context, the assistant queries historical project documents through a RAG pipeline and returns cited answers. This supports faster decisions and avoids repeated investigation work.\n\nMidday execution: UC07, Automating Routine Workflows (48.3%). Jira status changes trigger Power Automate flows with Azure OpenAI support, so hand-offs, notifications, and recurring subtask creation happen automatically. This reduces manual coordination friction across teams.\n\nEnd of day or end of week: UC12, Automated Status Reports (48.3%, highest mean value). Live Jira metrics are converted into a first-draft status narrative through the GenAI Lab agent and MCP. The PM reviews and finalizes, so reporting time drops while accountability remains human-owned.\n\nContinuous background support: UC04, Forecasting Timeline Delays (41.4%). Historical Jira patterns feed Azure ML and surface early warning indicators in Power BI. This gives proactive risk visibility before slippage becomes critical.\n\nFor each use case, the Success Metrics row defines how we measure impact after rollout, so benefits are tracked with clear operational KPIs.\n\nSo the message is simple: these use cases are not separate tools-they form an AI-supported operating rhythm across the PM workday, from capture, to retrieval, to execution, to reporting, to risk prevention."
    },
    {
      id: 9,
      title: "The Implementation Roadmap",
      visual: (
        <div className="flex flex-col h-full w-full justify-center p-6 space-y-6">
          <div className="flex items-center">
            <div className="w-32 text-right pr-6 py-4 border-r-4 border-emerald-500 font-bold text-slate-700">Months 1-3</div>
            <div className="pl-6 flex-1">
              <div className="bg-emerald-50 rounded-xl p-5 border border-emerald-200 shadow-sm relative overflow-hidden">
                <div className="absolute top-0 right-0 bg-emerald-500 text-white text-xs font-bold px-3 py-1 rounded-bl-lg">WAVE 1: QUICK WINS</div>
                <h4 className="text-lg font-bold text-emerald-900 mb-1" data-edit-id="s9_wave1_title">{slidesContent.s9_wave1_title}</h4>
                <p className="text-sm text-emerald-700 mb-3 font-medium" data-edit-id="s9_wave1_subtitle">{slidesContent.s9_wave1_subtitle}</p>
                <div className="mb-3 rounded-lg border border-emerald-300 bg-white/80 px-3 py-2">
                  <p className="text-[11px] font-bold uppercase tracking-wide text-emerald-800">What this wave means</p>
                  <p className="text-[12px] leading-snug text-emerald-900" data-edit-id="s9_wave1_desc">
                    {slidesContent.s9_wave1_desc}
                  </p>
                </div>
                <ul className="space-y-2 text-sm text-slate-700">
                  <li className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-emerald-600" /> UC14: Drafting Meeting Minutes & Summaries</li>
                  <li className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-emerald-600" /> UC12: Automated Status Reports</li>
                  <li className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-emerald-600" /> UC07: Automating Routine Workflows</li>
                </ul>
              </div>
            </div>
          </div>

          <div className="flex items-center">
            <div className="w-32 text-right pr-6 py-4 border-r-4 border-[#007AB3] font-bold text-slate-700">Months 4-9</div>
            <div className="pl-6 flex-1">
              <div className="bg-[#f0f7fb] rounded-xl p-5 border border-[#b3d7e8] shadow-sm relative overflow-hidden">
                <div className="absolute top-0 right-0 bg-[#007AB3] text-white text-xs font-bold px-3 py-1 rounded-bl-lg">WAVE 2: DATA INTENSIVE</div>
                <h4 className="text-lg font-bold text-[#003781] mb-1" data-edit-id="s9_wave2_title">{slidesContent.s9_wave2_title}</h4>
                <p className="text-sm text-[#007AB3] mb-3 font-medium" data-edit-id="s9_wave2_subtitle">{slidesContent.s9_wave2_subtitle}</p>
                <div className="mb-3 rounded-lg border border-[#9cc7de] bg-white/80 px-3 py-2">
                  <p className="text-[11px] font-bold uppercase tracking-wide text-[#003781]">What this wave means</p>
                  <p className="text-[12px] leading-snug text-[#003781]" data-edit-id="s9_wave2_desc">
                    {slidesContent.s9_wave2_desc}
                  </p>
                </div>
                <ul className="space-y-2 text-sm text-slate-700">
                  <li className="flex items-center gap-2"><PieChart className="w-4 h-4 text-[#007AB3]" /> UC02: AI PM Assistant & Knowledge Retrieval</li>
                  <li className="flex items-center gap-2"><PieChart className="w-4 h-4 text-[#007AB3]" /> UC04: Forecasting Timeline Delays</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      ),
      script: "So, how do we actually build this without overwhelming the organization? Based on the dependency analysis in my research, I’ve designed a two-wave implementation roadmap.\n\nWe don't do everything at once. Wave 1 covers the first three months, focusing on our quick wins: automated meeting minutes, status reports, and routine workflows. Why these first? Because my SLR data proves they have very low historical data dependencies. We can use existing tools to deliver immediate, visible value. This wave reduces coordination overhead and builds the stakeholder trust we need.\n\nWave 2, spanning months 4 to 9, introduces the heavy hitters: the AI PM Assistant and Timeline Forecasting. Why wait? Because these predictive tools require clean historical data aggregation and complex RAG infrastructure. They absolutely depend on the data governance and trust that we establish during Wave 1. By sequencing it this way, we systematically de-risk the rollout."
    },
    {
      id: 10,
      title: "Key Enablers for Leadership",
      visual: (
        <div className="flex flex-col h-full w-full justify-center p-8 gap-6">
          <div className="flex items-center gap-6 bg-white p-6 rounded-xl border-l-4 border-l-[#003781] shadow-sm">
            <div className="bg-[#e6f2f7] p-4 rounded-full">
              <Lock className="w-8 h-8 text-[#003781]" />
            </div>
            <div>
              <h3 className="text-xl font-bold text-slate-800" data-edit-id="s10_enabler1_title">{slidesContent.s10_enabler1_title}</h3>
              <p className="text-slate-600" data-edit-id="s10_enabler1_desc">{slidesContent.s10_enabler1_desc}</p>
            </div>
          </div>

          <div className="flex items-center gap-6 bg-white p-6 rounded-xl border-l-4 border-l-[#007AB3] shadow-sm">
            <div className="bg-[#f0f7fb] p-4 rounded-full">
              <Cable className="w-8 h-8 text-[#007AB3]" />
            </div>
            <div>
              <h3 className="text-xl font-bold text-slate-800" data-edit-id="s10_enabler2_title">{slidesContent.s10_enabler2_title}</h3>
              <p className="text-slate-600" data-edit-id="s10_enabler2_desc">{slidesContent.s10_enabler2_desc}</p>
            </div>
          </div>

          <div className="flex items-center gap-6 bg-white p-6 rounded-xl border-l-4 border-l-emerald-600 shadow-sm">
            <div className="bg-emerald-50 p-4 rounded-full">
              <UserCheck className="w-8 h-8 text-emerald-600" />
            </div>
            <div>
              <h3 className="text-xl font-bold text-slate-800" data-edit-id="s10_enabler3_title">{slidesContent.s10_enabler3_title}</h3>
              <p className="text-slate-600" data-edit-id="s10_enabler3_desc">{slidesContent.s10_enabler3_desc}</p>
            </div>
          </div>

        </div>
      ),
      script: "To close, I want to share the practical implications of this thesis for Allianz Technology leadership. Simply buying an AI tool won't bridge the contextual implementation gap. To make this roadmap succeed, there are three things we must get right:\n\n1. Data Governance is a Prerequisite, not an afterthought: Our Wave 2 predictive models will fail if our Jira data is messy. We must enforce strict data quality standards during Wave 1 so the models have a clean history to learn from.\n2. Integration over Isolation: We don't need to buy shiny new standalone SaaS tools. Our success relies on a unified integration layer—using APIs to connect Jira, Azure DevOps, and Confluence to our AI models.\n3. Human-in-the-loop is mandatory: We must refuse 'black box' recommendations. AI is here to augment our PMs, not replace their judgment. Every automated output must have a human reviewer before it goes live.\n\nI am looking for 2 to 3 pilot teams to test our Wave 1 initiatives in the FIFRO project next month. Let's start getting our Friday afternoons back. Thank you."
    },
    {
      id: 11,
      title: "Research Boundaries",
      visual: (
        <div className="flex h-full w-full items-center justify-center p-8">
          <div className="flex flex-col items-center text-center max-w-xl bg-white p-10 rounded-2xl border border-slate-200 shadow-md">
            <Scale className="w-20 h-20 text-[#007AB3] mb-6" />
            <h3 className="text-2xl font-bold text-[#003781] mb-6" data-edit-id="s11_heading">{slidesContent.s11_heading}</h3>

            <div className="w-full space-y-5 text-left">
              <div className="bg-slate-50 p-5 rounded-xl border border-slate-100 flex gap-5 items-center">
                <UserCheck className="w-7 h-7 text-slate-400 shrink-0" />
                <p className="text-slate-700 text-base"><span className="font-bold" data-edit-id="s11_limit1">{slidesContent.s11_limit1}</span> <span data-edit-id="s11_limit1_desc">{slidesContent.s11_limit1_desc}</span></p>
              </div>
              <div className="bg-slate-50 p-5 rounded-xl border border-slate-100 flex gap-5 items-center">
                <Database className="w-7 h-7 text-slate-400 shrink-0" />
                <p className="text-slate-700 text-base"><span className="font-bold" data-edit-id="s11_limit2">{slidesContent.s11_limit2}</span> <span data-edit-id="s11_limit2_desc">{slidesContent.s11_limit2_desc}</span></p>
              </div>
              <div className="bg-slate-50 p-5 rounded-xl border border-slate-100 flex gap-5 items-center">
                <AlertTriangle className="w-7 h-7 text-slate-400 shrink-0" />
                <p className="text-slate-700 text-base"><span className="font-bold" data-edit-id="s11_limit3">{slidesContent.s11_limit3}</span> <span data-edit-id="s11_limit3_desc">{slidesContent.s11_limit3_desc}</span></p>
              </div>
            </div>
          </div>
        </div>
      ),
      script: "Now, to be fully transparent, this research does come with a few boundaries.\n\nFirst, from an academic standpoint, the systematic data extraction and coding were performed by me as a single researcher, which naturally carries a slight subjectivity risk. Second, our survey reflects a specific snapshot in time. The analysis relies on the 45 practitioners who have participated so far. While this is an excellent representative sample of delivery roles here. Third, strict SLR protocols limited inclusion of very new studies without real-world evidence, which reduces exposure to emerging areas like Agentic AI."
    },
    {
      id: 12,
      title: "Thank You",
      visual: (
        <div className="flex h-full w-full items-center justify-center p-12 bg-slate-50 relative">
          <div className="bg-white p-4 rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex items-center justify-center">
            <img
              src="/ppt-assets/Thank you.png"
              alt="Thank You"
              className="max-h-[65vh] w-auto rounded-xl shadow-inner"
            />
          </div>
          <div className="absolute bottom-4 right-6 text-[10px] text-slate-400">
            Image source: ChatGPT
          </div>
        </div>
      ),
      script: "Thank you for your attention. I am now happy to answer any questions you may have regarding my research, the findings, or the proposed implementation roadmap."
    }
  ];

  if (isAudienceView) {
    return (
      <div className="w-full h-screen bg-white overflow-hidden relative flex flex-col font-sans">
        {/* Header Ribbon for Audience */}
        <div className="bg-[#003781] text-white px-8 py-4 flex justify-between items-center shrink-0">
          <div>
            <h1 className="text-[10px] font-bold uppercase tracking-widest text-[#b3d7e8]">Allianz Technology Thesis Defense</h1>
            <h2 className="text-xl font-semibold">{slides[currentSlide].title}</h2>
          </div>
        </div>

        {/* Fullscreen Prompt Overlay - Visible only when NOT fullscreen */}
        {!isFullscreen && (
          <div className="absolute inset-0 z-[60] bg-black/50 flex items-center justify-center backdrop-blur-sm">
            <button
              onClick={toggleFullscreen}
              className="px-8 py-4 bg-[#003781] text-white rounded-xl shadow-2xl text-xl font-bold hover:bg-[#00285e] transition flex items-center gap-3 transform hover:scale-105 active:scale-95"
            >
              <Maximize2 className="w-8 h-8" />
              Click to Enter Fullscreen
            </button>
          </div>
        )}

        {/* Main Content Area */}
        <div className="flex-1 w-full h-full relative" ref={slideContainerRef}>
          {slides[currentSlide].visual}
        </div>

        {/* Expanded Image Modal (Synced Logic) */}
        {expandedImage && (
          <div
            className="fixed inset-0 z-[100] bg-black/90 flex items-center justify-center p-4"
            onClick={() => setExpandedImage(null)}
          >
            <img
              src={expandedImage.src}
              alt={expandedImage.alt}
              className="max-h-[95vh] max-w-[95vw] object-contain rounded shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            />
            <button
              onClick={() => setExpandedImage(null)}
              className="absolute top-6 right-6 p-2 rounded-full bg-white/10 text-white hover:bg-white/20"
            >
              <X className="w-8 h-8" />
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <>
      <div
        className="flex flex-col lg:flex-row w-full h-screen bg-slate-100 overflow-hidden font-sans no-print"
        style={{ '--sidebar-width': `${sidebarWidth}%` }}
      >

        {/* Presentation Viewer Area */}
        <div className={`flex flex-col p-4 lg:p-8 flex-1 ease-in-out ${isDragging ? '' : 'transition-all duration-300'}`}>

          {/* The Slide Container */}
          <div className="flex-1 bg-white rounded-2xl shadow-xl border border-slate-200 flex flex-col overflow-hidden relative">
            {/* Header */}
            <div className="bg-[#003781] text-white px-8 py-4 flex justify-between items-center">
              <div>
                <h1 className="text-[10px] font-bold uppercase tracking-widest text-[#b3d7e8]">Allianz Technology Thesis Defense</h1>
                <h2 className="text-xl font-semibold">{slides[currentSlide].title}</h2>
              </div>
              <div className="flex items-center gap-4">
                <div className="text-[#b3d7e8] font-medium text-sm flex items-center gap-2">
                  Slide {currentSlide + 1} of {slides.length}
                </div>
                <button
                  onClick={handleSaveToSource}
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 border border-emerald-500 text-white hover:bg-emerald-700 transition flex items-center gap-2 text-xs font-semibold shadow-sm relative"
                  title="Save local text edits to source code"
                >
                  <Database className="w-4 h-4" />
                  Save to Code
                  {pendingCount > 0 && (
                    <span className="absolute -top-2 -right-2 bg-red-500 text-white text-[10px] rounded-full min-w-[18px] h-[18px] flex items-center justify-center font-bold animate-pulse shadow-lg">
                      {pendingCount}
                    </span>
                  )}
                </button>
                <button
                  onClick={launchAudienceView}
                  className="px-3 py-1.5 rounded-lg bg-[#004b9e] border border-[#7aa9d6] text-white hover:bg-[#005bb5] transition flex items-center gap-2 text-xs font-semibold shadow-sm"
                  title="Launch Audience Window (Dual Screen Mode)"
                >
                  <MonitorPlay className="w-4 h-4" />
                  Audience View
                </button>
                <div className="relative">
                  <button
                    onClick={() => setIsExportMenuOpen(!isExportMenuOpen)}
                    className="px-3 py-1.5 rounded-lg border border-[#7aa9d6] text-white hover:bg-[#00285e] transition flex items-center gap-2 text-xs font-semibold"
                    title="Export Presentation"
                  >
                    <Printer className="w-4 h-4" />
                    Export
                    <X className={`w-3 h-3 transition-transform ${isExportMenuOpen ? 'rotate-0' : 'rotate-45'}`} style={{ display: isExportMenuOpen ? 'none' : 'none' }} />
                    <ChevronRight className={`w-3 h-3 transition-transform ${isExportMenuOpen ? 'rotate-90' : 'rotate-0'}`} />
                  </button>

                  {isExportMenuOpen && (
                    <div className="absolute right-0 mt-2 w-48 bg-white rounded-lg shadow-xl border border-slate-200 py-1 z-[100] animate-in fade-in zoom-in duration-200">
                      <button
                        onClick={() => { handlePrint(); setIsExportMenuOpen(false); }}
                        className="w-full text-left px-4 py-2 text-sm text-slate-700 hover:bg-slate-100 flex items-center gap-3"
                      >
                        <FileText className="w-4 h-4 text-red-500" />
                        Export to PDF
                      </button>
                      <button
                        onClick={handleExportHTML}
                        className="w-full text-left px-4 py-2 text-sm text-slate-700 hover:bg-slate-100 flex items-center gap-3"
                      >
                        <FileText className="w-4 h-4 text-blue-500" />
                        Export to HTML
                      </button>
                    </div>
                  )}
                </div>
                <button
                  onClick={toggleFullscreen}
                  className="px-3 py-1.5 rounded-lg border border-[#7aa9d6] text-white hover:bg-[#00285e] transition flex items-center gap-2 text-xs font-semibold"
                  title={isFullscreen ? 'Exit Full Screen' : 'Enter Full Screen'}
                >
                  {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                  {isFullscreen ? 'Exit Full Screen' : 'Full Screen'}
                </button>
              </div>
            </div>

            {/* Main Visual Content */}
            <div className="flex-1 overflow-y-auto bg-slate-50/30" ref={slideContainerRef}>
              {slides[currentSlide].visual}
            </div>

            {/* Progress Bar */}
            <div className="h-1.5 w-full bg-slate-200">
              <div
                className="h-full bg-[#007AB3] transition-all duration-300 ease-in-out"
                style={{ width: `${((currentSlide + 1) / slides.length) * 100}%` }}
              ></div>
            </div>
          </div>

          {/* Navigation Controls */}
          <div className="mt-4 flex justify-between items-center px-2">
            <button
              onClick={prevSlide}
              disabled={currentSlide === 0}
              className={`px-6 py-2 rounded-lg font-medium flex items-center gap-2 ${currentSlide === 0 ? 'bg-slate-200 text-slate-400 cursor-not-allowed' : 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-300 shadow-sm transition'}`}
            >
              ← Previous
            </button>

            {/* FOOLPROOF TOGGLE BUTTON IN THE BOTTOM NAV */}
            <button
              onClick={() => setIsPanelOpen(!isPanelOpen)}
              className="px-6 py-2 rounded-lg font-bold flex items-center gap-2 border-2 border-[#003781] text-[#003781] hover:bg-[#003781] hover:text-white transition-all shadow-sm"
            >
              {isPanelOpen ? (
                <><ChevronRight className="w-5 h-5" /> Hide Notes</>
              ) : (
                <><Menu className="w-5 h-5" /> Show Notes</>
              )}
            </button>

            <button
              onClick={nextSlide}
              disabled={currentSlide === slides.length - 1}
              className={`px-6 py-2 rounded-lg font-medium flex items-center gap-2 ${currentSlide === slides.length - 1 ? 'bg-slate-200 text-slate-400 cursor-not-allowed' : 'bg-[#003781] text-white hover:bg-[#00285e] shadow-sm transition'}`}
            >
              Next →
            </button>
          </div>
        </div>

        {/* Resizer Handle (Desktop Only) */}
        {isPanelOpen && (
          <div
            className="hidden lg:flex flex-col justify-center items-center w-2 -ml-1 cursor-col-resize hover:bg-slate-200/50 active:bg-slate-200 z-20 group transition-colors duration-150"
            onMouseDown={() => setIsDragging(true)}
          >
            <div className="h-8 w-1 bg-slate-300 rounded-full group-hover:bg-[#007AB3] transition-colors" />
          </div>
        )}

        {/* Sidebar Area - Script & Q&A Assistant */}
        {isPanelOpen && (
          <div className={`w-full lg:w-[var(--sidebar-width)] bg-white flex flex-col h-[50vh] lg:h-full border-t lg:border-t-0 border-slate-200 shadow-2xl z-10 relative ${isDragging ? '' : 'transition-all duration-300 ease-in-out'}`}>

            {/* Close Panel Button */}
            <button
              onClick={() => setIsPanelOpen(false)}
              className="absolute top-2 right-2 z-50 p-2 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-lg transition-colors border border-slate-200"
              title="Close Panel"
            >
              <X className="w-4 h-4" />
            </button>

            {/* Tabs */}
            <div className="flex border-b border-slate-200 bg-slate-50 shrink-0 pr-12">
              <button
                onClick={() => setSidebarTab('script')}
                className={`flex-1 py-4 flex justify-center items-center gap-2 font-bold text-sm transition-colors ${sidebarTab === 'script' ? 'text-[#003781] border-b-2 border-[#003781] bg-white' : 'text-slate-500 hover:text-slate-700'}`}
              >
                <Mic className="w-4 h-4" />
                Teleprompter
              </button>
              <button
                onClick={() => setSidebarTab('qa')}
                className={`flex-1 py-4 flex justify-center items-center gap-2 font-bold text-sm transition-colors ${sidebarTab === 'qa' ? 'text-[#007AB3] border-b-2 border-[#007AB3] bg-white' : 'text-slate-500 hover:text-slate-700'}`}
              >
                <BrainCircuit className="w-4 h-4" />
                AI Q&A Assistant
              </button>
            </div>

            {/* Tab Content: Teleprompter Script */}
            {sidebarTab === 'script' && (
              <div className="flex-1 flex flex-col p-6 bg-slate-800 text-slate-100 overflow-hidden">
                <div className="flex items-center justify-between mb-4 border-b border-slate-700 pb-2 shrink-0">
                  <h3 className="text-xs uppercase tracking-widest text-slate-400">Slide {currentSlide + 1} Script</h3>
                  <span id="save-status-indicator" className="text-[10px] italic px-2 py-0.5 rounded transition-colors duration-300 bg-slate-700/50 text-slate-500">
                    Auto-saved locally
                  </span>
                </div>
                <textarea
                  value={customScripts[currentSlide] !== undefined ? customScripts[currentSlide] : slides[currentSlide].script}
                  onChange={handleScriptChange}
                  className="flex-1 w-full bg-transparent resize-none outline-none text-[17px] leading-relaxed text-slate-200 font-light placeholder-slate-500"
                  placeholder="Type your presentation notes here..."
                />
              </div>
            )}

            {/* Tab Content: Gemini AI Q&A Assistant */}
            {sidebarTab === 'qa' && (
              <div className="flex-1 flex flex-col bg-slate-50 overflow-hidden">
                <div className="flex-1 overflow-y-auto p-4 space-y-4">
                  {qaHistory.map((msg, idx) => (
                    <div key={idx} className={`flex gap-3 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                      {msg.role === 'model' && (
                        <div className="w-8 h-8 rounded-full bg-[#007AB3] flex items-center justify-center shrink-0 shadow-sm">
                          <Bot className="w-5 h-5 text-white" />
                        </div>
                      )}
                      <div className={`p-3 rounded-lg max-w-[85%] text-sm shadow-sm ${msg.role === 'user' ? 'bg-[#003781] text-white rounded-br-none' : 'bg-white text-slate-800 border border-slate-200 rounded-bl-none'}`}>
                        {msg.text}
                      </div>
                    </div>
                  ))}
                  {isTyping && (
                    <div className="flex gap-3 justify-start">
                      <div className="w-8 h-8 rounded-full bg-[#007AB3] flex items-center justify-center shrink-0">
                        <Loader2 className="w-5 h-5 text-white animate-spin" />
                      </div>
                      <div className="p-3 rounded-lg bg-white border border-slate-200 text-slate-500 text-sm">
                        Searching thesis context...
                      </div>
                    </div>
                  )}
                  <div ref={chatEndRef} />
                </div>

                {/* Input Area */}
                <div className="p-4 bg-white border-t border-slate-200 shrink-0">
                  <form onSubmit={handleAskQuestion} className="flex gap-2">
                    <input
                      type="text"
                      value={qaInput}
                      onChange={(e) => setQaInput(e.target.value)}
                      placeholder="e.g., Why not start with Wave 2?"
                      className="flex-1 border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#007AB3]"
                      disabled={isTyping}
                    />
                    <button
                      type="submit"
                      disabled={isTyping || !qaInput.trim()}
                      className="bg-[#003781] text-white p-2 rounded-lg hover:bg-[#00285e] disabled:opacity-50 transition"
                    >
                      <Send className="w-5 h-5" />
                    </button>
                  </form>
                  <p className="text-[10px] text-center text-slate-400 mt-2">Powered by Gemini 2.5 Flash</p>
                </div>
              </div>
            )}
          </div>
        )}

        {expandedImage && (
          <div
            className="fixed inset-0 z-[100] bg-black/80 flex items-center justify-center p-6"
            onClick={() => setExpandedImage(null)}
          >
            <button
              onClick={() => setExpandedImage(null)}
              className="absolute top-4 right-4 p-2 rounded-lg bg-white/10 text-white hover:bg-white/20 border border-white/20"
              title="Close"
            >
              <X className="w-5 h-5" />
            </button>
            <img
              src={expandedImage.src}
              alt={expandedImage.alt}
              className="max-h-[90vh] max-w-[90vw] object-contain rounded-lg shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            />
          </div>
        )}

        {/* Toast Notification */}
        {toast && (
          <div className={`fixed bottom-6 right-6 z-[200] px-5 py-3 rounded-xl shadow-2xl border text-sm font-medium flex items-center gap-2 animate-[slideUp_0.3s_ease-out] ${toast.type === 'success' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' :
            toast.type === 'error' ? 'bg-red-50 border-red-200 text-red-800' :
              'bg-blue-50 border-blue-200 text-blue-800'
            }`}>
            <span>{toast.type === 'success' ? '✓' : toast.type === 'error' ? '✗' : 'ⓘ'}</span>
            {toast.message}
          </div>
        )}
      </div>

      {/* Global Style for Printing */}
      <style>{`
        @media print {
          body, html {
            height: auto !important;
            overflow: visible !important;
            background: white !important;
            margin: 0 !important;
            padding: 0 !important;
          }
          .no-print {
            display: none !important;
          }
          .print-container {
            display: block !important;
            width: 297mm !important;
            background: white !important;
          }
          .print-slide {
            page-break-after: always;
            break-after: page;
            width: 297mm !important;
            height: 210mm !important; /* A4 Landscape Height */
            overflow: hidden !important;
            display: flex !important;
            flex-direction: column !important;
            background: white !important;
            position: relative !important;
          }
          .print-slide.allow-overflow {
            height: auto !important;
            min-height: 210mm !important;
            overflow: visible !important;
          }
          .print-header {
            height: 60px !important; /* Actual printed height */
            background: #003781 !important;
            color: white !important;
            padding: 0 2rem !important;
            display: flex !important;
            align-items: center !important;
            justify-content: space-between !important;
            flex-shrink: 0 !important;
          }
          .print-content {
            /* Virtual Resolution to match desktop layout */
            width: 1400px !important; 
            height: 925px !important; /* (210mm/0.8) - (60px/0.8) approx */
            zoom: 0.8; /* Scales 1400px to approx 1120px (297mm) */
            margin: 0 auto !important;
            overflow: hidden !important;
            display: block !important;
            position: relative !important;
          }
          .print-slide.allow-overflow .print-content {
            height: auto !important;
            overflow: visible !important;
          }
          /* Ensure slide internal content fills the virtual viewport */
          .print-content > div {
            width: 100% !important;
            height: 100% !important;
          }
          .print-slide.allow-overflow .print-content > div {
            height: auto !important;
          }
          /* Force color printing */
          * {
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          @page {
            size: A4 landscape;
            margin: 0;
          }
        }
        .print-container {
          display: none;
        }
      `}</style>

      {/* Hidden Print Container */}
      <div className="print-container">
        {slides.map((slide, index) => (
          <div key={index} className={`print-slide ${slide.id === 4 ? 'allow-overflow' : ''}`}>
            <div className="print-header">
              <div>
                <h1 className="text-[10px] font-bold uppercase tracking-widest text-[#b3d7e8]">Allianz Technology Thesis Defense</h1>
                <h2 className="text-xl font-semibold leading-tight">{slide.title}</h2>
              </div>
              <div className="text-[#b3d7e8] font-bold text-xs">Slide {index + 1}</div>
            </div>
            <div className="print-content">
              {slide.visual}
            </div>
          </div>
        ))}
      </div>
    </>
  );
}

