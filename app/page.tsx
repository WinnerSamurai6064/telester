'use client';

import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Send, Plus, MessageSquare, Sparkles, Terminal, Zap } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '@/lib/firebase';
import { collection, addDoc, query, orderBy, onSnapshot, serverTimestamp, limit } from 'firebase/firestore';
import { getChatResponse } from '@/lib/openrouter';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import ReactMarkdown from 'react-markdown';
import { Toaster, toast } from 'sonner';

interface Message {
  id?: string;
  text: string;
  sender: 'user' | 'ai';
  timestamp: any;
}

export default function AuroraChat() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [chatId, setChatId] = useState<string | null>(null);
  const [model, setModel] = useState('google/gemma-2-9b-it');
  const scrollRef = useRef<HTMLDivElement>(null);

  const models = [
    { id: 'google/gemma-2-9b-it', name: 'GEMMA_2' },
    { id: 'qwen/qwen-2.5-72b-instruct', name: 'QWEN_2.5' },
    { id: 'meta-llama/llama-3.1-405b-instruct', name: 'LLAMA_3.1' },
  ];

  // Initialize a chat session if none exists
  useEffect(() => {
    const initChat = async () => {
      try {
        const chatRef = await addDoc(collection(db, 'chats'), {
          title: 'New Session',
          createdAt: serverTimestamp(),
        });
        setChatId(chatRef.id);
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, 'chats');
      }
    };
    initChat();
  }, []);

  // Listen for messages
  useEffect(() => {
    if (!chatId) return;

    const q = query(
      collection(db, 'chats', chatId, 'messages'),
      orderBy('timestamp', 'asc'),
      limit(50)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const msgs: Message[] = [];
      snapshot.forEach((doc) => {
        msgs.push({ id: doc.id, ...doc.data() } as Message);
      });
      setMessages(msgs);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, `chats/${chatId}/messages`);
    });

    return () => unsubscribe();
  }, [chatId]);

  // Scroll to bottom
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages]);

  const handleSend = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!input.trim() || !chatId || isLoading) return;

    const userText = input.trim();
    setInput('');
    setIsLoading(true);

    try {
      // Add user message to Firestore
      await addDoc(collection(db, 'chats', chatId, 'messages'), {
        text: userText,
        sender: 'user',
        timestamp: serverTimestamp(),
      });

      // Prepare context for AI
      const context = messages.map(m => ({
        role: m.sender === 'user' ? 'user' : 'assistant',
        content: m.text
      }));
      context.push({ role: 'user', content: userText });

      // Get AI response
      const aiResponse = await getChatResponse(context, model);

      // Add AI message to Firestore
      await addDoc(collection(db, 'chats', chatId, 'messages'), {
        text: aiResponse,
        sender: 'ai',
        timestamp: serverTimestamp(),
      });
    } catch (error: any) {
      toast.error(error.message || 'Something went wrong');
      console.error(error);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <main className="relative h-screen w-screen flex overflow-hidden">
      <div className="aurora-container" />
      <Toaster position="top-center" theme="dark" />

      <div className="flex-1 grid grid-cols-[260px_1fr] gap-5 p-5 h-full w-full">
        {/* Sidebar */}
        <aside className="sidebar-glass rounded-[24px] flex flex-col overflow-hidden z-10">
          <div className="p-6 border-b border-white/10">
            <div className="flex items-center gap-2 font-extrabold text-2xl tracking-tighter">
              <div className="logo-dot" />
              AURORA
            </div>
          </div>
          
          <div className="flex-1 p-3 overflow-y-auto">
            <span className="status-pill px-3 mb-2 block">Active Sockets</span>
            <div className="space-y-1">
              <div className="px-4 py-3 rounded-xl text-sm bg-white/10 border border-y2k-accent text-white cursor-pointer">
                Project Gemma_v4.0.1
              </div>
              <div className="px-4 py-3 rounded-xl text-sm text-white/70 hover:bg-white/5 cursor-pointer transition-colors">
                Neural Architecture Sync
              </div>
              <div className="px-4 py-3 rounded-xl text-sm text-white/70 hover:bg-white/5 cursor-pointer transition-colors">
                Qwen Realtime Query
              </div>
              <div className="px-4 py-3 rounded-xl text-sm text-white/70 hover:bg-white/5 cursor-pointer transition-colors">
                Database Migration Alpha
              </div>
            </div>
          </div>

          <div className="p-6 text-[10px] opacity-50 text-center font-mono">
            v2.0.44 • GITHUB PAGES
          </div>
        </aside>

        {/* Main Chat Window */}
        <div className="frosted-glass rounded-[24px] flex flex-col relative z-10 overflow-hidden">
          {/* Chat Header */}
          <header className="h-[70px] border-b border-white/10 flex items-center justify-between px-8">
            <div className="flex gap-1.5">
              <div className="dot" />
              <div className="dot" />
              <div className="dot" />
            </div>

            <div className="flex items-center gap-4">
              <div className="flex gap-2">
                {models.map((m) => (
                  <button
                    key={m.id}
                    onClick={() => setModel(m.id)}
                    className={`text-[9px] font-mono px-2 py-1 border transition-all rounded-sm ${
                      model === m.id 
                        ? 'bg-y2k-accent text-black border-y2k-accent shadow-[0_0_10px_rgba(0,255,255,0.5)]' 
                        : 'text-white/40 border-white/10 hover:border-white/30'
                    }`}
                  >
                    {m.name}
                  </button>
                ))}
              </div>
              <div className="model-badge px-3 py-1 rounded-full text-[10px] font-bold">
                {models.find(m => m.id === model)?.name || 'AI_MODEL'}
              </div>
            </div>
            <div className="w-[30px]" />
          </header>

          {/* Messages Area */}
          <ScrollArea className="flex-1 px-10 py-8">
            <div className="max-w-4xl mx-auto space-y-6">
              <AnimatePresence initial={false}>
                {messages.length === 0 && !isLoading && (
                  <motion.div 
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="flex flex-col items-center justify-center py-20 text-center space-y-4"
                  >
                    <Sparkles className="w-12 h-12 text-y2k-accent/30" />
                    <p className="text-white/40 font-mono text-sm uppercase tracking-tighter">
                      Initiate protocol to begin transmission...
                    </p>
                  </motion.div>
                )}
                {messages.map((msg, i) => (
                  <motion.div
                    key={msg.id || i}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div className={`message max-w-[80%] px-6 py-4 rounded-[20px] ${
                      msg.sender === 'user' ? 'message-user' : 'message-ai'
                    }`}>
                      <div className="prose prose-invert prose-sm max-w-none text-white/90 leading-relaxed">
                        <ReactMarkdown>{msg.text}</ReactMarkdown>
                      </div>
                    </div>
                  </motion.div>
                ))}
                {isLoading && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="flex justify-start"
                  >
                    <div className="message message-ai px-6 py-4 rounded-[20px]">
                      <div className="flex gap-1.5">
                        <motion.div 
                          animate={{ scale: [1, 1.5, 1] }} 
                          transition={{ repeat: Infinity, duration: 1 }}
                          className="w-1.5 h-1.5 bg-y2k-accent rounded-full" 
                        />
                        <motion.div 
                          animate={{ scale: [1, 1.5, 1] }} 
                          transition={{ repeat: Infinity, duration: 1, delay: 0.2 }}
                          className="w-1.5 h-1.5 bg-y2k-accent rounded-full" 
                        />
                        <motion.div 
                          animate={{ scale: [1, 1.5, 1] }} 
                          transition={{ repeat: Infinity, duration: 1, delay: 0.4 }}
                          className="w-1.5 h-1.5 bg-y2k-accent rounded-full" 
                        />
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
              <div ref={scrollRef} />
            </div>
          </ScrollArea>

          {/* Input Bar */}
          <div className="px-8 pb-10 pt-6">
            <form onSubmit={handleSend} className="max-w-4xl mx-auto">
              <div className="input-wrapper flex items-center gap-3 p-2 pl-6">
                <input
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Enter your command..."
                  className="flex-1 bg-transparent border-none outline-none text-white text-base placeholder:text-white/30"
                />
                <button 
                  type="submit" 
                  disabled={isLoading || !input.trim()}
                  className="send-btn px-6 py-2.5 rounded-full font-bold text-sm uppercase tracking-wider disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  TRANSMIT
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </main>
  );
}
