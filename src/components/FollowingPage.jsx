
import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

function FollowingPage({ user, onOpenProfile }) {
  const [posts, setPosts] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  async function loadFollowingPosts() {
    if (!user?.id) {
      setPosts([])
      setLoading(false)
      return
    }

    setLoading(true)
    setError('')

    // Find the creators this user has subscribed to
    const { data: subscriptions, error: subscriptionError } =
      await supabase
        .from('subscriptions')
        .select('creator_id')
        .eq('subscriber_id', user.id)

    if (subscriptionError) {
      console.error(subscriptionError)
      setError(subscriptionError.message)
      setLoading(false)
      return
    }

    const creatorIds = [
      ...new Set((subscriptions || []).map(item => item.creator_id))
    ]

    if (creatorIds.length === 0) {
      setPosts([])
      setLoading(false)
      return
    }

    // Load posts from subscribed creators
    const { data, error: postsError } = await supabase
      .from('posts')
      .select(`
        id,
        user_id,
        post_type,
        caption,
        media_url,
        duration_seconds,
        created_at,
        profiles (
          username,
          display_name,
          avatar_url
        )
      `)
      .in('user_id', creatorIds)
      .order('created_at', { ascending: false })

    if (postsError) {
      console.error(postsError)
      setError(postsError.message)
      setPosts([])
    } else {
      setPosts(data || [])
    }

    setLoading(false)
  }

  useEffect(() => {
    loadFollowingPosts()
  }, [user?.id])

  const styles = {
    grid: {
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))',
      gap: '20px',
      marginTop: '25px'
    },
    card: {
      background: '#101a2b',
      border: '1px solid #1b304a',
      borderRadius: '13px',
      overflow: 'hidden'
    },
    media: {
      width: '100%',
      aspectRatio: '16 / 9',
      objectFit: 'cover',
      display: 'block',
      background: '#000'
    },
    button: {
      background: 'transparent',
      border: 'none',
      color: '#20d9ff',
      cursor: 'pointer',
      padding: 0,
      fontWeight: 'bold'
    }
  }

  return (
    <section style={{ marginTop: '25px', color: 'white' }}>
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: '12px'
      }}>
        <div>
          <h2 style={{ color: '#20d9ff', marginBottom: '6px' }}>
            Following Feed
          </h2>

          <p style={{ color: '#829bb5', marginTop: 0 }}>
            Latest posts from creators you subscribe to.
          </p>
        </div>

        <button
          onClick={loadFollowingPosts}
          disabled={loading}
          style={{
            background: '#122b45',
            color: '#20d9ff',
            border: '1px solid #294568',
            padding: '10px 16px',
            borderRadius: '8px',
            cursor: 'pointer'
          }}
        >
          ↻ Refresh
        </button>
      </div>

      {loading ? (
        <p style={{ color: '#829bb5' }}>
          Loading your Following feed...
        </p>
      ) : error ? (
        <div style={{
          background: '#301622',
          border: '1px solid #713044',
          padding: '18px',
          borderRadius: '10px'
        }}>
          <p>Could not load your Following feed.</p>
          <small>{error}</small>
          <br />
          <button
            onClick={loadFollowingPosts}
            style={{ ...styles.button, marginTop: '12px' }}
          >
            Try again
          </button>
        </div>
      ) : posts.length === 0 ? (
        <div style={{
          textAlign: 'center',
          padding: '55px 20px',
          background: '#101a2b',
          border: '1px solid #1b304a',
          borderRadius: '14px',
          marginTop: '25px'
        }}>
          <div style={{ fontSize: '45px' }}>♧</div>

          <h2>No posts in your feed yet</h2>

          <p style={{
            color: '#829bb5',
            lineHeight: 1.6
          }}>
            Subscribe to creators on NEXORA. Their new posts will appear here.
          </p>
        </div>
      ) : (
        <div style={styles.grid}>
          {posts.map(post => (
            <article key={post.id} style={styles.card}>
              {post.post_type === 'image' && (
                <img
                  src={post.media_url}
                  alt={post.caption || 'NEXORA post'}
                  style={styles.media}
                />
              )}

              {['video', 'short'].includes(post.post_type) && (
                <video
                  src={post.media_url}
                  controls
                  playsInline
                  preload="metadata"
                  style={styles.media}
                />
              )}

              <div style={{ padding: '15px' }}>
                <button
                  onClick={() => onOpenProfile?.(post.user_id)}
                  style={{
                    ...styles.button,
                    color: 'white',
                    fontSize: '15px'
                  }}
                >
                  {post.profiles?.display_name || 'NEXORA user'}
                </button>

                <button
                  onClick={() => onOpenProfile?.(post.user_id)}
                  style={{
                    display: 'block',
                    ...styles.button,
                    marginTop: '5px',
                    fontSize: '13px'
                  }}
                >
                  @{post.profiles?.username || 'user'}
                </button>

                <p style={{
                  color: '#d1dce9',
                  lineHeight: 1.5,
                  overflowWrap: 'anywhere'
                }}>
                  {post.caption}
                </p>

                <small style={{ color: '#7189a4' }}>
                  {new Date(post.created_at).toLocaleString()}
                </small>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  )
}

export default FollowingPage
