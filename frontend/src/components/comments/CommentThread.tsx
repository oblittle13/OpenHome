import { useState, useEffect, useRef, useCallback } from 'react'
import { formatDistanceToNow } from 'date-fns'
import { useAuth } from '@/contexts/AuthContext'
import { householdService } from '@/services/householdService'
import { commentService } from '@/services/commentService'
import type { Comment, HouseholdMember } from '@/types'
import toast from 'react-hot-toast'
import styles from './CommentThread.module.css'

interface Props {
  entityType: 'receipt' | 'task'
  entityId: number
  householdId: number
  title?: string
}

const AUTHOR_COLORS = ['#0F766E', '#7C3AED', '#EA580C', '#16A34A', '#D97706', '#DC2626', '#2563EB', '#0369A1']
const authorColor = (id: number) => AUTHOR_COLORS[id % AUTHOR_COLORS.length]

function renderContent(content: string) {
  return content.split(/(@\w+)/g).map((part, i) =>
    part.startsWith('@')
      ? <span key={i} className={styles.mention}>{part}</span>
      : part
  )
}

function timeAgo(date: string) {
  try {
    return formatDistanceToNow(new Date(date), { addSuffix: true })
  } catch {
    return date
  }
}

function Avatar({ name, authorId, size = 32 }: { name: string; authorId: number; size?: number }) {
  const initials = name
    .split(' ')
    .map(n => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()
  return (
    <div
      className={styles.avatar}
      style={{ width: size, height: size, background: authorColor(authorId), fontSize: size * 0.375 }}
    >
      {initials}
    </div>
  )
}

function MentionPicker({
  members,
  query,
  onSelect,
}: {
  members: HouseholdMember[]
  query: string
  onSelect: (m: HouseholdMember) => void
}) {
  const filtered = members
    .filter(
      m =>
        !query ||
        m.username.toLowerCase().includes(query) ||
        m.full_name.toLowerCase().includes(query)
    )
    .slice(0, 6)

  if (!filtered.length) return null

  return (
    <div className={styles.mentionPicker}>
      {filtered.map(m => (
        <button
          key={m.user_id}
          className={styles.mentionOption}
          onMouseDown={e => { e.preventDefault(); onSelect(m) }}
        >
          <Avatar name={m.full_name} authorId={m.user_id} size={26} />
          <span className={styles.mentionFullName}>{m.full_name}</span>
          <span className={styles.mentionHandle}>@{m.username}</span>
        </button>
      ))}
    </div>
  )
}

export function CommentThread({ entityType, entityId, householdId, title = 'Comments' }: Props) {
  const { user } = useAuth()
  const [comments, setComments] = useState<Comment[]>([])
  const [members, setMembers] = useState<HouseholdMember[]>([])
  const [isLoading, setIsLoading] = useState(true)

  // Main compose
  const [content, setContent] = useState('')
  const [isPosting, setIsPosting] = useState(false)
  const mainRef = useRef<HTMLTextAreaElement>(null)

  // Reply
  const [replyTo, setReplyTo] = useState<Comment | null>(null)
  const [replyContent, setReplyContent] = useState('')
  const [isPostingReply, setIsPostingReply] = useState(false)
  const replyRef = useRef<HTMLTextAreaElement>(null)

  // Edit
  const [editingId, setEditingId] = useState<number | null>(null)
  const [editContent, setEditContent] = useState('')

  // Mention picker
  const [mentionQuery, setMentionQuery] = useState('')
  const [showMention, setShowMention] = useState(false)
  const [mentionTarget, setMentionTarget] = useState<'main' | 'reply' | 'edit'>('main')

  useEffect(() => {
    const load = async () => {
      setIsLoading(true)
      try {
        const [coms, mems] = await Promise.allSettled([
          commentService.getComments(entityType, entityId),
          householdService.getMembers(householdId),
        ])
        if (coms.status === 'fulfilled') setComments(coms.value)
        if (mems.status === 'fulfilled') {
          const raw = mems.value as unknown
          setMembers(Array.isArray(raw) ? raw as HouseholdMember[] : ((raw as { results: HouseholdMember[] }).results ?? []))
        }
      } finally {
        setIsLoading(false)
      }
    }
    load()
  }, [entityType, entityId, householdId])

  // Auto-focus reply textarea when replyTo changes
  useEffect(() => {
    if (replyTo) {
      setTimeout(() => replyRef.current?.focus(), 50)
    }
  }, [replyTo])

  const parseMentionFromEvent = (
    e: React.ChangeEvent<HTMLTextAreaElement>,
    setter: (v: string) => void,
    target: 'main' | 'reply' | 'edit'
  ) => {
    const text = e.target.value
    setter(text)
    const cursor = e.target.selectionStart ?? text.length
    const before = text.slice(0, cursor)
    const match = before.match(/@(\w*)$/)
    if (match) {
      setMentionQuery(match[1].toLowerCase())
      setShowMention(true)
      setMentionTarget(target)
    } else {
      setShowMention(false)
    }
  }

  const insertMention = useCallback(
    (member: HouseholdMember) => {
      const isMain = mentionTarget === 'main'
      const isReply = mentionTarget === 'reply'
      const text = isMain ? content : isReply ? replyContent : editContent
      const setter = isMain ? setContent : isReply ? setReplyContent : setEditContent
      const ref = isMain ? mainRef : isReply ? replyRef : null

      const cursor = ref?.current?.selectionStart ?? text.length
      const before = text.slice(0, cursor)
      const after = text.slice(cursor)
      const match = before.match(/@(\w*)$/)
      if (!match) return

      const newBefore = before.slice(0, before.length - match[0].length) + `@${member.username} `
      setter(newBefore + after)
      setShowMention(false)
      setMentionQuery('')

      setTimeout(() => {
        ref?.current?.focus()
        const pos = newBefore.length
        ref?.current?.setSelectionRange(pos, pos)
      }, 0)
    },
    [mentionTarget, content, replyContent, editContent]
  )

  const postComment = async () => {
    const text = content.trim()
    if (!text) return
    setIsPosting(true)
    try {
      const comment = await commentService.createComment({
        entity_type: entityType,
        entity_id: entityId,
        household: householdId,
        content: text,
      })
      setComments(prev => [...prev, { ...comment, replies: comment.replies ?? [], reply_count: comment.reply_count ?? 0 }])
      setContent('')
      window.dispatchEvent(new Event('notifications:changed'))
    } catch {
      toast.error('Failed to post comment')
    } finally {
      setIsPosting(false)
    }
  }

  const postReply = async () => {
    const text = replyContent.trim()
    if (!text || !replyTo) return
    setIsPostingReply(true)
    try {
      const reply = await commentService.createComment({
        entity_type: entityType,
        entity_id: entityId,
        household: householdId,
        content: text,
        parent: replyTo.id,
      })
      setComments(prev =>
        prev.map(c =>
          c.id === replyTo.id
            ? { ...c, replies: [...(c.replies ?? []), reply], reply_count: (c.reply_count ?? 0) + 1 }
            : c
        )
      )
      setReplyContent('')
      setReplyTo(null)
      window.dispatchEvent(new Event('notifications:changed'))
    } catch {
      toast.error('Failed to post reply')
    } finally {
      setIsPostingReply(false)
    }
  }

  const deleteComment = async (commentId: number, parentId?: number) => {
    try {
      await commentService.deleteComment(commentId)
      if (parentId !== undefined) {
        setComments(prev =>
          prev.map(c =>
            c.id === parentId
              ? { ...c, replies: c.replies.filter(r => r.id !== commentId), reply_count: Math.max(0, (c.reply_count ?? 1) - 1) }
              : c
          )
        )
      } else {
        setComments(prev => prev.filter(c => c.id !== commentId))
      }
    } catch {
      toast.error('Failed to delete comment')
    }
  }

  const startEdit = (comment: Comment) => {
    setEditingId(comment.id)
    setEditContent(comment.content)
  }

  const saveEdit = async (comment: Comment, parentId?: number) => {
    const text = editContent.trim()
    if (!text) return
    try {
      const updated = await commentService.editComment(comment.id, text)
      if (parentId !== undefined) {
        setComments(prev =>
          prev.map(c =>
            c.id === parentId
              ? { ...c, replies: c.replies.map(r => (r.id === comment.id ? updated : r)) }
              : c
          )
        )
      } else {
        setComments(prev => prev.map(c => (c.id === comment.id ? { ...updated, replies: c.replies, reply_count: c.reply_count } : c)))
      }
      setEditingId(null)
      setEditContent('')
    } catch {
      toast.error('Failed to save edit')
    }
  }

  const cancelEdit = () => {
    setEditingId(null)
    setEditContent('')
  }

  const handleKeyDown = (
    e: React.KeyboardEvent<HTMLTextAreaElement>,
    action: () => void
  ) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault()
      action()
    }
    if (e.key === 'Escape') {
      setShowMention(false)
    }
  }

  const totalCount = comments.length + comments.reduce((n, c) => n + (c.reply_count ?? 0), 0)

  const renderComment = (comment: Comment, parentId?: number) => {
    const isOwn = user?.id === comment.author
    const isEditing = editingId === comment.id

    return (
      <div key={comment.id} className={`${styles.comment} ${parentId !== undefined ? styles.reply : ''}`}>
        <Avatar name={comment.author_name} authorId={comment.author} size={parentId !== undefined ? 26 : 32} />
        <div className={styles.commentBody}>
          <div className={styles.commentHeader}>
            <span className={styles.authorName}>{comment.author_name}</span>
            <span className={styles.timestamp}>{timeAgo(comment.created_at)}</span>
            {isOwn && !isEditing && (
              <div className={styles.commentActions}>
                <button className={styles.actionLink} onClick={() => startEdit(comment)}>Edit</button>
                <button className={styles.actionLink} onClick={() => deleteComment(comment.id, parentId)}>Delete</button>
              </div>
            )}
          </div>

          {isEditing ? (
            <div className={styles.editForm}>
              <div className={styles.textareaWrap}>
                <textarea
                  value={editContent}
                  onChange={e => parseMentionFromEvent(e, setEditContent, 'edit')}
                  onKeyDown={e => handleKeyDown(e, () => saveEdit(comment, parentId))}
                  className={styles.textarea}
                  rows={2}
                  autoFocus
                />
                {showMention && mentionTarget === 'edit' && (
                  <MentionPicker members={members} query={mentionQuery} onSelect={insertMention} />
                )}
              </div>
              <div className={styles.editActions}>
                <button className={styles.cancelBtn} onClick={cancelEdit}>Cancel</button>
                <button className={styles.postBtn} onClick={() => saveEdit(comment, parentId)} disabled={!editContent.trim()}>Save</button>
              </div>
            </div>
          ) : (
            <p className={styles.commentContent}>{renderContent(comment.content)}</p>
          )}

          {!isEditing && parentId === undefined && (
            <button
              className={styles.replyBtn}
              onClick={() => setReplyTo(replyTo?.id === comment.id ? null : comment)}
            >
              {replyTo?.id === comment.id ? 'Cancel reply' : `↩ Reply${(comment.reply_count ?? 0) > 0 ? ` (${comment.reply_count})` : ''}`}
            </button>
          )}
        </div>
      </div>
    )
  }

  if (isLoading) {
    return <div className={styles.loading}>Loading comments...</div>
  }

  return (
    <div className={styles.thread}>
      <h3 className={styles.threadTitle}>{title} {totalCount > 0 && <span className={styles.count}>{totalCount}</span>}</h3>

      {comments.length === 0 && (
        <p className={styles.empty}>No comments yet. Start the conversation!</p>
      )}

      <div className={styles.commentList}>
        {comments.map(comment => (
          <div key={comment.id} className={styles.commentGroup}>
            {renderComment(comment)}

            {/* Replies */}
            {(comment.replies?.length ?? 0) > 0 && (
              <div className={styles.replies}>
                {comment.replies.map(reply => renderComment(reply, comment.id))}
              </div>
            )}

            {/* Inline reply form */}
            {replyTo?.id === comment.id && (
              <div className={styles.replyForm}>
                <Avatar name={user?.full_name ?? user?.username ?? '?'} authorId={user?.id ?? 0} size={26} />
                <div className={styles.replyFormInner}>
                  <div className={styles.replyingTo}>
                    Replying to <span className={styles.mention}>@{comment.author_name.split(' ')[0]}</span>
                  </div>
                  <div className={styles.textareaWrap}>
                    <textarea
                      ref={replyRef}
                      value={replyContent}
                      onChange={e => parseMentionFromEvent(e, setReplyContent, 'reply')}
                      onKeyDown={e => handleKeyDown(e, postReply)}
                      placeholder="Write a reply... (@ to mention)"
                      className={styles.textarea}
                      rows={2}
                    />
                    {showMention && mentionTarget === 'reply' && (
                      <MentionPicker members={members} query={mentionQuery} onSelect={insertMention} />
                    )}
                  </div>
                  <div className={styles.formActions}>
                    <span className={styles.hint}>⌘↵ to post</span>
                    <button className={styles.cancelBtn} onClick={() => { setReplyTo(null); setReplyContent('') }}>Cancel</button>
                    <button className={styles.postBtn} onClick={postReply} disabled={!replyContent.trim() || isPostingReply}>
                      {isPostingReply ? 'Posting...' : 'Post Reply'}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* New comment compose */}
      <div className={styles.compose}>
        <Avatar name={user?.full_name ?? user?.username ?? '?'} authorId={user?.id ?? 0} />
        <div className={styles.composeInner}>
          <div className={styles.textareaWrap}>
            <textarea
              ref={mainRef}
              value={content}
              onChange={e => parseMentionFromEvent(e, setContent, 'main')}
              onKeyDown={e => handleKeyDown(e, postComment)}
              placeholder="Add a comment... (@ to mention someone)"
              className={styles.textarea}
              rows={2}
            />
            {showMention && mentionTarget === 'main' && (
              <MentionPicker members={members} query={mentionQuery} onSelect={insertMention} />
            )}
          </div>
          <div className={styles.formActions}>
            <span className={styles.hint}>⌘↵ to post</span>
            <button
              className={styles.postBtn}
              onClick={postComment}
              disabled={!content.trim() || isPosting}
            >
              {isPosting ? 'Posting...' : 'Post'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
