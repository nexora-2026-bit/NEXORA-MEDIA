
import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

function SavedVideos({ user, onWatchVideo }) {
  const [savedPosts, setSavedPosts] = useState([])
  const [loading, setLoading] = useState(true)
  const [removingId, setRemovingId] = useState(null)
  const [message, setMessage] = useState('')

  async function loadSavedVideos() {
    if (!user?.id) return

    setLoading(true)
    setMessage('')

    const { data, error } = await supabase
      .from('saved_posts')
      .select(`
        id,
        post_id,
        created_at,
        posts (
          id,
          user_id,
          post_type,
          caption,
          media_url,
          duration_seconds,
          created_at,
          allow_downloads,
          profiles (
            username,
            display_name
          )
        )
      `)
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })

    if (error) {
      console.error('Saved videos error:', error.message)
      setMessage(`Could not load saved videos: ${error.message}`)
      setSavedPosts([])
    } else {
      const videos = (data || [])
        .map(item => ({
          ...item.posts,
          saved_id: item.id,
          saved_at: item.created_at
        }))
        .filter(post =>
          post && ['video', 'short'].includes(post.post_type)
        )

      setSavedPosts(videos)
    }

    setLoading(false)
  }

  useEffect(() => {
    loadSavedVideos()
  }, [user?.id])

  async function removeSavedVideo(post) {
    if (!user?.id || removingId) return

    setRemovingId(post.id)

    const { error } = await supabase
      .from('saved_posts')
      .delete()
      .eq('user_id', user.id)
      .eq('post_id', post.id)

    if (error) {
      setMessage(`Could not remove video: ${error.message}`)
    } else {
      setSavedPosts(previous =>
        previous.filter(item => item.id !== post.id)
      )
    }

    setRemovingId(null)
  }

  return (
    <section style={styles.container}>
      <div style={styles.heading}>
        <div>
          <h2 style={styles.title}>▤ Saved Videos</h2>
          <p style={styles.subtitle}>
            Videos and Shorts you've saved.
          </p>
        </div>

        <button
          onClick={loadSavedVideos}
          style={styles.refreshButton}
        >
          ↻ Refresh
        </button>
      </div>

      {message && (
        <p style={styles.message}>{message}</p>
      )}

      {loading ? (
        <p style={styles.message}>Loading your saved videos...</p>
      ) : savedPosts.length === 0 ? (
        <div style={styles.empty}>
          <div style={styles.emptyIcon}>▤</div>
          <h3>No saved videos yet</h3>
          <p>
            When you save a video or Short, it will appear here.
          </p>
        </div>
      ) : (
        <>
          <p style={styles.count}>
            {savedPosts.length} saved {savedPosts.length === 1 ? 'video' : 'videos'}
          </p>

          <div style={styles.grid}>
            {savedPosts.map(post => (
              <article key={post.id} style={styles.card}>
                <div style={styles.videoWrapper}>
                  <video
                    src={post.media_url}
                    controls
                    playsInline
                    preload="metadata"
                    style={styles.video}
                  />
                </div>

                <div style={styles.cardBody}>
                  <strong style={styles.creator}>
                    {post.profiles?.display_name || 'NEXORA creator'}
                  </strong>

                  <small style={styles.username}>
                    @{post.profiles?.username || 'user'}
                  </small>

                  <p style={styles.caption}>
                    {post.caption || 'No caption'}
                  </p>

                  <div style={styles.actions}>
                    <button
                      onClick={() => onWatchVideo?.(post)}
                      style={styles.watchButton}
                    >
                      ▶ Watch
                    </button>

                    <button
                      onClick={() => removeSavedVideo(post)}
                      disabled={removingId === post.id}
                      style={styles.removeButton}
                    >
                      {removingId === post.id
                        ? 'Removing...'
                        : 'Remove'}
                    </button>
                  </div>

                  <small style={styles.savedDate}>
                    Saved {new Date(post.saved_at).toLocaleDateString()}
                  </small>
                </div>
              </article>
            ))}
          </div>
        </>
      )}
    </section>
  )
}

const styles = {
  container: {
    marginTop: '25px',
    color: 'white'
  },
  heading: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: '12px',
    flexWrap: 'wrap'
  },
  title: {
    color: '#20d9ff',
    margin: 0,
    fontSize: '23px'
  },
  subtitle: {
    color: '#829bb5',
    fontSize: '13px'
  },
  refreshButton: {
    background: '#142b43',
    border: '1px solid #294568',
    color: '#20d9ff',
    padding: '10px 15px',
    borderRadius: '8px',
    cursor: 'pointer'
  },
  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))',
    gap: '20px',
    marginTop: '20px'
  },
  card: {
    background: '#101a2b',
    border: '1px solid #1b304a',
    borderRadius: '12px',
    overflow: 'hidden'
  },
  videoWrapper: {
    background: '#000'
  },
  video: {
    width: '100%',
    aspectRatio: '16 / 9',
    display: 'block',
    objectFit: 'contain'
  },
  cardBody: {
    padding: '15px'
  },
  creator: {
    display: 'block',
    fontSize: '14px'
  },
  username: {
    display: 'block',
    color: '#20d9ff',
    marginTop: '5px'
  },
  caption: {
    color: '#c5d2e1',
    fontSize: '14px',
    overflowWrap: 'anywhere'
  },
  actions: {
    display: 'flex',
    gap: '9px',
    marginTop: '14px'
  },
  watchButton: {
    flex: 1,
    padding: '10px',
    background: '#087dff',
    border: 'none',
    borderRadius: '7px',
    color: 'white',
    cursor: 'pointer'
  },
  removeButton: {
    padding: '10px 13px',
    background: '#38202c',
    border: '1px solid #704052',
    borderRadius: '7px',
    color: '#ff8ca3',
    cursor: 'pointer'
  },
  savedDate: {
    display: 'block',
    color: '#7189a4',
    marginTop: '12px'
  },
  count: {
    color: '#829bb5',
    fontSize: '13px'
  },
  message: {
    color: '#ff9a9a',
    marginTop: '20px'
  },
  empty: {
    textAlign: 'center',
    padding: '55px 15px',
    background: '#101a2b',
    border: '1px solid #1b304a',
    borderRadius: '12px',
    marginTop: '20px',
    color: '#829bb5'
  },
  emptyIcon: {
    fontSize: '45px',
    color: '#20d9ff'
  }
}

export default SavedVideos
