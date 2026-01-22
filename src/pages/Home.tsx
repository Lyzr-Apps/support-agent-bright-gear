/**
 * INTERCOM-STYLE CUSTOMER SUPPORT CHAT INTERFACE
 *
 * Agent Response Structure (from actual_test_response):
 * {
 *   status: "success" | "error",
 *   result: {
 *     answer: string,
 *     sources: any[],
 *     confidence: number,
 *     follow_up_suggestions: string[]
 *   },
 *   metadata: {
 *     agent_name: string,
 *     timestamp: string
 *   }
 * }
 */

import { useState, useEffect, useRef } from 'react'
import { callAIAgent, type NormalizedAgentResponse } from '@/utils/aiAgent'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import {
  Send,
  Bot,
  Minimize2,
  X,
  Loader2,
  ChevronDown,
  HelpCircle
} from 'lucide-react'

// Agent ID from PRD
const AGENT_ID = '6971e6171d92f5e2dd22c44b'

// TypeScript interfaces from actual_test_response
interface CustomerSupportResult {
  answer: string
  sources: any[]
  confidence: number
  follow_up_suggestions: string[]
}

interface Message {
  id: string
  role: 'user' | 'agent'
  content: string
  timestamp: Date
  sources?: any[]
  confidence?: number
  followUpSuggestions?: string[]
}

// Quick questions for initial chat
const QUICK_QUESTIONS = [
  'How can I reset my password?',
  'What are your pricing plans?',
  'Do you offer refunds?',
  'How do I contact support?'
]

// Format timestamp to HH:MM AM/PM
function formatTime(date: Date): string {
  const hours = date.getHours()
  const minutes = date.getMinutes()
  const ampm = hours >= 12 ? 'PM' : 'AM'
  const displayHours = hours % 12 || 12
  const displayMinutes = minutes.toString().padStart(2, '0')
  return `${displayHours}:${displayMinutes} ${ampm}`
}

// Typing indicator component
function TypingIndicator() {
  return (
    <div className="flex items-start gap-3 mb-4">
      <div className="flex-shrink-0 w-8 h-8 rounded-full bg-gray-200 flex items-center justify-center">
        <Bot className="h-4 w-4 text-gray-600" />
      </div>
      <div className="bg-gray-100 rounded-lg px-4 py-3">
        <div className="flex gap-1">
          <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
          <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
          <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
        </div>
      </div>
    </div>
  )
}

// Message bubble component
function MessageBubble({ message }: { message: Message }) {
  const isUser = message.role === 'user'

  return (
    <div className={`flex ${isUser ? 'justify-end' : 'items-start gap-3'} mb-4`}>
      {!isUser && (
        <div className="flex-shrink-0 w-8 h-8 rounded-full bg-gray-200 flex items-center justify-center">
          <Bot className="h-4 w-4 text-gray-600" />
        </div>
      )}
      <div className={`max-w-[75%] ${isUser ? 'text-right' : ''}`}>
        <div
          className={`inline-block rounded-lg px-4 py-2 ${
            isUser
              ? 'bg-blue-600 text-white'
              : 'bg-gray-100 text-gray-900'
          }`}
        >
          <p className="text-sm whitespace-pre-wrap break-words">{message.content}</p>
        </div>

        {/* Show confidence score if available and > 0.5 */}
        {!isUser && message.confidence !== undefined && message.confidence > 0.5 && (
          <div className="mt-1 ml-1">
            <Badge variant="outline" className="text-xs">
              {Math.round(message.confidence * 100)}% confident
            </Badge>
          </div>
        )}

        {/* Show sources if available */}
        {!isUser && message.sources && message.sources.length > 0 && (
          <div className="mt-2 ml-1">
            <details className="text-xs text-gray-600">
              <summary className="cursor-pointer hover:text-gray-900 flex items-center gap-1">
                <ChevronDown className="h-3 w-3" />
                Sources ({message.sources.length})
              </summary>
              <ul className="mt-1 ml-4 list-disc">
                {message.sources.map((source, idx) => (
                  <li key={idx}>{typeof source === 'string' ? source : JSON.stringify(source)}</li>
                ))}
              </ul>
            </details>
          </div>
        )}

        <p className="text-xs text-gray-500 mt-1 ml-1">{formatTime(message.timestamp)}</p>
      </div>
    </div>
  )
}

// Follow-up suggestions component
function FollowUpSuggestions({
  suggestions,
  onSelect
}: {
  suggestions: string[]
  onSelect: (suggestion: string) => void
}) {
  if (suggestions.length === 0) return null

  return (
    <div className="mb-4 ml-11">
      <p className="text-xs text-gray-600 mb-2">Suggested questions:</p>
      <div className="flex flex-wrap gap-2">
        {suggestions.map((suggestion, idx) => (
          <Button
            key={idx}
            variant="outline"
            size="sm"
            onClick={() => onSelect(suggestion)}
            className="text-xs"
          >
            {suggestion}
          </Button>
        ))}
      </div>
    </div>
  )
}

export default function Home() {
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [showQuickQuestions, setShowQuickQuestions] = useState(true)
  const scrollRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  // Auto-scroll to bottom when messages change
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [messages, loading])

  // Focus input on mount
  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  const sendMessage = async (text: string) => {
    if (!text.trim() || loading) return

    const trimmedText = text.trim()

    // Hide quick questions after first message
    setShowQuickQuestions(false)

    // Add user message
    const userMessage: Message = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: trimmedText,
      timestamp: new Date()
    }
    setMessages(prev => [...prev, userMessage])
    setInput('')
    setLoading(true)

    try {
      // Call AI agent
      const result = await callAIAgent(trimmedText, AGENT_ID)

      if (result.success && result.response.status === 'success') {
        const agentResult = result.response.result as CustomerSupportResult

        // Add agent message
        const agentMessage: Message = {
          id: `agent-${Date.now()}`,
          role: 'agent',
          content: agentResult.answer || 'I received your message.',
          timestamp: new Date(),
          sources: agentResult.sources || [],
          confidence: agentResult.confidence,
          followUpSuggestions: agentResult.follow_up_suggestions || []
        }
        setMessages(prev => [...prev, agentMessage])
      } else {
        // Error response
        const errorMessage: Message = {
          id: `agent-${Date.now()}`,
          role: 'agent',
          content: result.response.message || 'Sorry, I encountered an error. Please try again.',
          timestamp: new Date()
        }
        setMessages(prev => [...prev, errorMessage])
      }
    } catch (error) {
      // Network error
      const errorMessage: Message = {
        id: `agent-${Date.now()}`,
        role: 'agent',
        content: 'Sorry, I am having trouble connecting. Please try again later.',
        timestamp: new Date()
      }
      setMessages(prev => [...prev, errorMessage])
    } finally {
      setLoading(false)
      inputRef.current?.focus()
    }
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    sendMessage(input)
  }

  const handleQuickQuestion = (question: string) => {
    sendMessage(question)
  }

  const handleFollowUpSelect = (suggestion: string) => {
    sendMessage(suggestion)
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      sendMessage(input)
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-blue-50 flex items-center justify-center p-4">
      <Card className="w-full max-w-2xl h-[700px] shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="bg-gradient-to-r from-blue-600 to-blue-700 text-white px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center">
              <HelpCircle className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-lg font-semibold">Support Chat</h1>
              <p className="text-xs text-blue-100">We're here to help</p>
            </div>
          </div>
          <div className="flex gap-2">
            <Button
              variant="ghost"
              size="icon"
              className="text-white hover:bg-white/20"
            >
              <Minimize2 className="h-5 w-5" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="text-white hover:bg-white/20"
            >
              <X className="h-5 w-5" />
            </Button>
          </div>
        </div>

        {/* Messages Area */}
        <ScrollArea className="flex-1 px-6 py-4" ref={scrollRef}>
          {/* Welcome Message */}
          {messages.length === 0 && (
            <div className="mb-6">
              <div className="flex items-start gap-3 mb-4">
                <div className="flex-shrink-0 w-8 h-8 rounded-full bg-gray-200 flex items-center justify-center">
                  <Bot className="h-4 w-4 text-gray-600" />
                </div>
                <div className="bg-gray-100 rounded-lg px-4 py-3 max-w-[80%]">
                  <p className="text-sm text-gray-900">
                    Hello! Welcome to our support chat. How can I help you today?
                  </p>
                </div>
              </div>

              {/* Quick Questions */}
              {showQuickQuestions && (
                <div className="ml-11 mb-4">
                  <p className="text-xs text-gray-600 mb-2">Common questions:</p>
                  <div className="flex flex-col gap-2">
                    {QUICK_QUESTIONS.map((question, idx) => (
                      <Button
                        key={idx}
                        variant="outline"
                        size="sm"
                        onClick={() => handleQuickQuestion(question)}
                        className="justify-start text-left h-auto py-2 px-3 text-sm"
                      >
                        {question}
                      </Button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Message History */}
          {messages.map((message, idx) => {
            const showFollowUps =
              message.role === 'agent' &&
              message.followUpSuggestions &&
              message.followUpSuggestions.length > 0 &&
              idx === messages.length - 1 &&
              !loading

            return (
              <div key={message.id}>
                <MessageBubble message={message} />
                {showFollowUps && (
                  <FollowUpSuggestions
                    suggestions={message.followUpSuggestions}
                    onSelect={handleFollowUpSelect}
                  />
                )}
              </div>
            )
          })}

          {/* Typing Indicator */}
          {loading && <TypingIndicator />}
        </ScrollArea>

        <Separator />

        {/* Input Area */}
        <div className="p-4 bg-gray-50">
          <form onSubmit={handleSubmit} className="flex gap-2">
            <Input
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Type your question..."
              maxLength={500}
              disabled={loading}
              className="flex-1"
            />
            <Button
              type="submit"
              disabled={!input.trim() || loading}
              className="bg-blue-600 hover:bg-blue-700 text-white"
            >
              {loading ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                <Send className="h-5 w-5" />
              )}
            </Button>
          </form>
          <p className="text-xs text-gray-500 mt-2 text-center">
            {input.length}/500 characters
          </p>
        </div>
      </Card>
    </div>
  )
}
