
import { useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'

function VideoWatchPage({
  post,
  user,
  onBack,
  onOpenProfile,
  onSelectVideo
}) {
  const videoRef = useRef(null)

  const [subscribed, setSubscribed] = useState(false)
  const [subscriberCount, setSubscriberCount] = useState(0)
  const [subscriptionLoading, setSubscriptionLoading] = useState(true)

  const [liked, setLiked] = useState(false)
  const [likeCount, setLikeCount] = useState(0)
  const [likeLoading, setLikeLoading] = useState(false)

  const [comments, setComments] = useState([])
  const [commentText, setCommentText] = useState('')
  const [commentLoading, setCommentLoading] = useState(false)

  const [fullscreen, setFullscreen] = useState(false)

  const creatorId = post?.user_id
  const isOwnVideo = creatorId === user?.id

  useEffect(() => {
    if (!post?.id || !user?.id || !creatorId) return

    loadSubscription()
    loadLikes()
    loadComments()
  }, [post?.id, user?.id])

  async function loadSubscription() {
    setSubscriptionLoading(true)

    const { count, error: countError } = await supabase
      .from('subscriptions')
      .select('id', { count: 'exact', head: true })
      .eq('creator_id', creatorId)

    if (countError) {
      console.error('Subscriber count error:', countError.message)
    } else {
      setSubscriberCount(count || 0)
    }

    if (!isOwnVideo) {
      const { data, error } = await supabase
        .from('subscriptions')
        .select('id')
        .eq('subscriber_id', user.id)
        .eq('creator_id', creatorId)
        .maybeSingle()

      if (error) {
        console.error('Subscription loading error:', error.message)
      } else {
        setSubscribed(!!data)
      }
    }

    setSubscriptionLoading(false)
  }

  async function toggleSubscribe() {
    if (isOwnVideo || subscriptionLoading) return

    setSubscriptionLoading(true)

    if (subscribed) {
      const { error } = await supabase
        .from('subscriptions')
        .delete()
        .eq('subscriber_id', user.id)
        .eq('creator_id', creatorId)

      if (error) {
        alert(`Unsubscribe failed: ${error.message}`)
      } else {
        setSubscribed(false)
        setSubscriberCount(count => Math.max(count - 1, 0))
      }
    } else {
      const { error } = await supabase
        .from('subscriptions')
        .insert({
          subscriber_id: user.id,
          creator_id: creatorId
        })

      if (error) {
        alert(`Subscribe failed: ${error.message}`)
      } else {
        setSubscribed(true)
        setSubscriberCount(count => count + 1)
      }
    }

    setSubscriptionLoading(false)
  }

  async function loadLikes() {
    const { data, error } = await supabase
      .from('likes')
      .select('id, user_id')
      .eq('post_id', post.id)

    if (error) {
      console.error('Likes loading error:', error.message)
      return
    }

    setLikeCount(data.length)
    setLiked(data.some(item => item.user_id === user.id))
  }

  async function toggleLike() {
    if (likeLoading) return

    setLikeLoading(true)

    if (liked) {
      const { error } = await supabase
        .from('likes')
        .delete()
        .eq('post_id', post.id)
        .eq('user_id', user.id)

      if (error) {
        alert(error.message)
      } else {
        setLiked(false)
        setLikeCount(count => Math.max(count - 1, 0))
      }
    } else {
      const { error } = await supabase
        .from('likes')
        .insert({
          post_id: post.id,
          user_id: user.id
        })

      if (error) {
        alert(error.message)
      } else {
        setLiked(true)
        setLikeCount(count => count + 1)
      }
    }

    setLikeLoading(false)
  }

  async function loadComments() {
    const { data, error } = await supabase
      .from('comments')
      .select(`
        id,
        user_id,
        content,
        created_at,
        profiles (
          username,
          display_name
        )
      `)
      .eq('post_id', post.id)
      .is('parent_id', null)
      .order('created_at', { ascending: true })

    if (error) {
      console.error('Comments loading error:', error.message)
      return
    }

    setComments(data || [])
  }

  async function publishComment() {
    const content = commentText.trim()

    if (!content || commentLoading) return

    setCommentLoading(true)

    const { error } = await supabase
      .from('comments')
      .insert({
        post_id: post.id,
        user_id: user.id,
        content
      })

    if (error) {
      alert(`Comment failed: ${error.message}`)
    } else {
      setCommentText('')
      await loadComments()
    }

    setCommentLoading(false)
  }

  async function toggleFullscreen() {
    const player = videoRef.current

    if (!player) return

    try {
      if (!document.fullscreenElement) {
        await player.requestFullscreen()
      } else {
        await document.exitFullscreen()
      }
    } catch (error) {
      console.error('Fullscreen error:', error)
    }
  }

  useEffect(() => {
    function handleFullscreenChange() {
      setFullscreen(!!document.fullscreenElement)
    }

    document.addEventListener('fullscreenchange', handleFullscreenChange)

    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange)
    }
  }, [])

  if (!post) {
    return <p style={{ color: 'white' }}>Video not found.</p>
  }

  const pageStyle = {
    minHeight: '100vh',
    background: '#060b16',
    color: 'white',
    padding: '22px',
    boxSizing: 'border-box',
    fontFamily: 'Arial, sans-serif'
  }

  const buttonStyle = {
    background: '#14243a',
    color: 'white',
    border: '1px solid #294568',
    borderRadius: '9px',
    padding: '11px 17px',
    cursor: 'pointer'
  }

  return (
    <div style={pageStyle}>
      <button onClick={onBack} style={buttonStyle}>
        ← Back to videos
      </button>

      <div style={{
        display: 'grid',
        gridTemplateColumns: 'minmax(0, 1fr) 300px',
        gap: '25px',
        maxWidth: '1450px',
        margin: '25px auto'
      }}>
        <main style={{ minWidth: 0 }}>
          <div
            ref={videoRef}
            style={{
              position: 'relative',
              width: '100%',
              background: '#000',
              borderRadius: '13px',
              overflow: 'hidden',
              aspectRatio: '16 / 9'
            }}
          >
            <video
              src={post.media_url}
              controls
              autoPlay
              playsInline
              preload="metadata"
              style={{
                width: '100%',
                height: '100%',
                display: 'block',
                background: '#000'
              }}
            />

            <button
              onClick={toggleFullscreen}
              style={{
                position: 'absolute',
                right: '15px',
                top: '15px',
                background: '#000a',
                border: '1px solid #ffffff55',
                color: 'white',
                borderRadius: '7px',
                padding: '9px 12px',
                cursor: 'pointer'
              }}
            >
              {fullscreen ? 'Exit fullscreen' : '⛶ Fullscreen'}
            </button>
          </div>

          <h1 style={{
            fontSize: '23px',
            lineHeight: 1.4,
            marginTop: '20px'
          }}>
            {post.caption || 'Untitled video'}
          </h1>

          <div style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '15px',
            flexWrap: 'wrap',
            marginTop: '18px'
          }}>
            <button
              onClick={() => onOpenProfile?.(creatorId)}
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '5px',
                background: 'transparent',
                border: 'none',
                color: 'white',
                cursor: 'pointer',
                textAlign: 'left',
                padding: 0
              }}
            >
              <strong>
                {post.profiles?.display_name || 'NEXORA Creator'}
              </strong>

              <small style={{ color: '#20d9ff' }}>
                @{post.profiles?.username || 'creator'}
              </small>
            </button>

            <div style={{
              display: 'flex',
              gap: '10px',
              flexWrap: 'wrap',
              alignItems: 'center'
            }}>
              {!isOwnVideo && (
                <button
                  onClick={toggleSubscribe}
                  disabled={subscriptionLoading}
                  style={{
                    background: subscribed ? '#26384d' : '#087dff',
                    color: 'white',
                    border: 'none',
                    borderRadius: '25px',
                    padding: '12px 20px',
                    fontWeight: 'bold',
                    cursor: 'pointer'
                  }}
                >
                  {subscriptionLoading
                    ? 'Please wait...'
                    : subscribed
                      ? '✓ Subscribed'
                      : 'Subscribe'}
                </button>
              )}

              <button
                onClick={toggleLike}
                disabled={likeLoading}
                style={buttonStyle}
              >
                {liked ? '♥' : '♡'} {likeCount} Likes
              </button>
            </div>
          </div>

          <p style={{
            color: '#829bb5',
            fontSize: '13px',
            marginTop: '12px'
          }}>
            {subscriberCount.toLocaleString()} Subscribers
          </p>

          <section style={{
            marginTop: '35px',
            padding: '20px',
            background: '#101a2b',
            border: '1px solid #1b304a',
            borderRadius: '12px'
          }}>
            <h2>Comments ({comments.length})</h2>

            <div style={{
              display: 'flex',
              gap: '10px',
              marginTop: '15px'
            }}>
              <input
                value={commentText}
                onChange={event => setCommentText(event.target.value)}
                onKeyDown={event => {
                  if (event.key === 'Enter') publishComment()
                }}
                placeholder="Write a comment..."
                maxLength={2000}
                style={{
                  flex: 1,
                  minWidth: 0,
                  padding: '13px',
                  background: '#071426',
                  color: 'white',
                  border: '1px solid #294568',
                  borderRadius: '8px'
                }}
              />

              <button
                onClick={publishComment}
                disabled={commentLoading || !commentText.trim()}
                style={buttonStyle}
              >
                {commentLoading ? 'Posting...' : 'Post'}
              </button>
            </div>

            <div style={{ marginTop: '20px' }}>
              {comments.length === 0 ? (
                <p style={{ color: '#829bb5' }}>
                  No comments yet. Start the conversation!
                </p>
              ) : (
                comments.map(comment => (
                  <div
                    key={comment.id}
                    style={{
                      padding: '13px 0',
                      borderBottom: '1px solid #263b5c'
                    }}
                  >
                    <strong>
                      {comment.profiles?.display_name || 'NEXORA user'}
                    </strong>

                    <small style={{
                      color: '#20d9ff',
                      marginLeft: '8px'
                    }}>
                      @{comment.profiles?.username || 'user'}
                    </small>

                    <p style={{
                      color: '#d1dce9',
                      overflowWrap: 'anywhere'
                    }}>
                      {comment.content}
                    </p>
                  </div>
                ))
              )}
            </div>
          </section>
        </main>

        <aside>
          <h2 style={{ fontSize: '18px' }}>
            Up next
          </h2>

          <p style={{ color: '#829bb5', fontSize: '14px' }}>
            Recommended videos will appear here.
          </p>
        </aside>
      </div>
    </div>
  )
}

export default VideoWatchPage
