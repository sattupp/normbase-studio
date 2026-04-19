'use client'

import { useState, useRef, useEffect } from 'react'
import { X, Send, Loader2, Terminal, CheckCircle2 } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import { cn } from '@/lib/utils'
import { chatDesign } from '@/lib/api'

interface Message {
  role: 'user' | 'assistant'
  content: string
  updated_ddl?: string | null
}

interface DesignChatProps {
  currentDDL: string
  onClose: () => void
  onSchemaUpdate: (ddl: string) => void
}

export default function DesignChat({ currentDDL, onClose, onSchemaUpdate }: DesignChatProps) {
  const [messages, setMessages] = useState<Message[]>([
    {
      role: 'assistant',
      content: "I'm your Schema Advisor. Ask me to add indexes, optimize for concurrency, normalize tables, or explain any design decision.",
    }
  ])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const bottomRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const send = async () => {
    const msg = input.trim()
    if (!msg || loading) return

    setInput('')
    setMessages(prev => [...prev, { role: 'user', content: msg }])
    setLoading(true)

    try {
      const history = messages.map(m => ({ role: m.role, content: m.content }))
      const result = await chatDesign(msg, currentDDL, history)
      setMessages(prev => [...prev, {
        role: 'assistant',
        content: result.reply,
        updated_ddl: result.updated_ddl,
      }])
      if (result.updated_ddl) {
        onSchemaUpdate(result.updated_ddl)
      }
    } catch (e) {
      setMessages(prev => [...prev, {
        role: 'assistant',
        content: `Error: ${e instanceof Error ? e.message : 'Request failed'}`,
      }])
    } finally {
      setLoading(false)
    }
  }

  const handleKey = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      send()
    }
  }

  return (
    <motion.div
      initial={{ x: 400, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      exit={{ x: 400, opacity: 0 }}
      transition={{ type: 'spring', damping: 28, stiffness: 260 }}
      className="fixed right-0 top-0 bottom-0 w-[380px] z-50 flex flex-col border-l border-border bg-card shadow-2xl"
    >
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-border bg-surface/60 backdrop-blur-sm shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-[var(--acc-a)]/15 border border-[var(--acc-a)]/25 flex items-center justify-center">
            <Terminal size={13} className="text-[var(--acc-a)]" />
          </div>
          <div>
            <p className="text-sm font-bold font-display tracking-wide text-text-primary">SCHEMA ADVISOR</p>
            <p className="text-[10px] text-text-muted font-mono">Refine your design through conversation</p>
          </div>
        </div>
        <button
          onClick={onClose}
          className="p-1.5 rounded-lg hover:bg-hover text-text-muted hover:text-text-primary transition-colors"
        >
          <X size={16} />
        </button>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {messages.map((msg, i) => (
          <div key={i} className={cn('flex', msg.role === 'user' ? 'justify-end' : 'justify-start')}>
            <div className={cn(
              'max-w-[88%] rounded-xl px-3 py-2.5 text-sm leading-relaxed',
              msg.role === 'user'
                ? 'bg-[var(--acc-a)] text-white rounded-br-sm'
                : 'bg-surface border border-border text-text-primary rounded-bl-sm'
            )}>
              <p className="whitespace-pre-wrap">{msg.content}</p>
              {msg.updated_ddl && (
                <div className="mt-2 flex items-center gap-1.5 text-xs font-medium text-emerald-400">
                  <CheckCircle2 size={12} />
                  Schema Updated
                </div>
              )}
            </div>
          </div>
        ))}

        {loading && (
          <div className="flex justify-start">
            <div className="bg-surface border border-border rounded-xl rounded-bl-sm px-4 py-3">
              <div className="flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-[var(--acc-a)] animate-bounce" style={{ animationDelay: '0ms' }} />
                <span className="w-1.5 h-1.5 rounded-full bg-[var(--acc-b)] animate-bounce" style={{ animationDelay: '150ms' }} />
                <span className="w-1.5 h-1.5 rounded-full bg-[var(--acc-c)] animate-bounce" style={{ animationDelay: '300ms' }} />
              </div>
            </div>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Suggested prompts */}
      {messages.length === 1 && (
        <div className="px-4 pb-2 flex flex-wrap gap-1.5 shrink-0">
          {[
            'Add optimistic locking',
            'Add missing indexes',
            'Explain BCNF here',
            'Add soft delete',
          ].map(p => (
            <button
              key={p}
              onClick={() => setInput(p)}
              className="text-xs px-2.5 py-1 rounded-full border border-border bg-surface hover:bg-hover text-text-secondary hover:text-text-primary transition-colors"
            >
              {p}
            </button>
          ))}
        </div>
      )}

      {/* Input */}
      <div className="px-4 py-3 border-t border-border bg-surface/60 backdrop-blur-sm shrink-0">
        <div className="flex items-end gap-2">
          <textarea
            ref={inputRef}
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={handleKey}
            placeholder="Ask about your schema…"
            rows={2}
            className="flex-1 resize-none bg-card border border-border rounded-xl px-3 py-2 text-sm text-text-primary placeholder:text-text-muted outline-none focus:border-indigo-500/60 transition-colors"
          />
          <button
            onClick={send}
            disabled={!input.trim() || loading}
            className={cn(
              'p-2.5 rounded-xl transition-all',
              input.trim() && !loading
                ? 'bg-[var(--acc-a)] hover:opacity-85 text-white'
                : 'bg-surface text-text-muted cursor-not-allowed'
            )}
          >
            {loading ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
          </button>
        </div>
        <p className="text-[10px] text-text-muted mt-1.5 text-center">Enter to send · Shift+Enter for newline</p>
      </div>
    </motion.div>
  )
}
