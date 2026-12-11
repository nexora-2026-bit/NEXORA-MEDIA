
import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

function ExplorePage({ user, onOpenProfile }) {
  const [people, setPeople] = useState([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [searching, setSearching] = useState(false)
  const [subscribing, setSubscribing] = useState([])
  const [outgoing, setOutgoing] = useState([])
  const [incoming, setIncoming] = useState([])
  const [subscriberCounts, setSubscriberCounts] = useState({})

  const [activeChat, setActiveChat] = useState(null)
  const [messages, setMessages] = useState([])
  const [messageDraft, setMessageDraft] = useState('')
  const [messagesLoading, setMessagesLoading] = useState(false)
  const [sending, setSending] = useState(false)

  async function loadSubscriptionData(profileIds) {
    if (!profileIds.length) {
      setOutgoing([])
      setIncoming([])
      setSubscriberCounts({})
      return
    }

    const { data, error } = await supabase
      .from('subscriptions')
      .select('subscriber_id, creator_id')
      .or(`subscriber_id.eq.${user.id},creator_id.eq.${user.id}`)

    if (error) {
      console.error('Subscription loading error:', error.message)
      return
    }

    const rows = data || []

    setOutgoing(
      rows
        .filter(row => row.subscriber_id === user.id)
        .map(row => row.creator_id)
    )

    setIncoming(
      rows
        .filter(row => row.creator_id === user.id)
        .map(row => row.subscriber_id)
    )

    const { data: countData, error: countError } = await supabase
      .from('subscriptions')
      .select('creator_id')
      .in('creator_id', profileIds)

    if (countError) {
      console.error('Subscriber count error:', countError.message)
      return
    }

    const counts = {}

    ;(countData || []).forEach(row => {
      counts[row.creator_id] = (counts[row.creator_id] || 0) + 1
    })

    setSubscriberCounts(counts)
  }

  async function loadPeople() {
    setLoading(true)

    const { data, error } = await supabase
      .from('profiles')
      .select('id, username, display_name, avatar_url, bio')
      .neq('id', user.id)
      .limit(40)

    if (error) {
      console.error('Explore loading error:', error.message)
      alert(`Could not load accounts: ${error.message}`)
      setPeople([])
      setLoading(false)
      return
    }

    const results = data || []
    setPeople(results)

    await loadSubscriptionData(results.map(person => person.id))

    setLoading(false)
  }

  async function searchPeople() {
    const term = search.trim().replace(/^@/, '')

    if (!term) {
      await loadPeople()
      return
    }

    setSearching(true)

    const [usernameResult, nameResult] = await Promise.all([
      supabase
        .from('profiles')
        .select('id, username, display_name, avatar_url, bio')
        .ilike('username', `%${term}%`)
        .neq('id', user.id)
        .limit(30),

      supabase
        .from('profiles')
        .select('id, username, display_name, avatar_url, bio')
        .ilike('display_name', `%${term}%`)
        .neq('id', user.id)
        .limit(30)
    ])

    if (usernameResult.error || nameResult.error) {
      alert(
        usernameResult.error?.message ||
        nameResult.error?.message ||
        'Search failed.'
      )
      setSearching(false)
      return
    }

    const combined = [
      ...(usernameResult.data || []),
      ...(nameResult.data || [])
    ]

    const unique = Array.from(
      new Map(combined.map(person => [person.id, person])).values()
    )

    setPeople(unique)

    await loadSubscriptionData(unique.map(person => person.id))

    setSearching(false)
  }

  async function toggleSubscription(person) {
    if (!user?.id || subscribing.includes(person.id)) return

    setSubscribing(previous => [...previous, person.id])

    const alreadySubscribed = outgoing.includes(person.id)

    if (alreadySubscribed) {
      const { error } = await supabase
        .from('subscriptions')
        .delete()
        .eq('subscriber_id', user.id)
        .eq('creator_id', person.id)

      if (error) {
        alert(`Unsubscribe failed: ${error.message}`)
      } else {
        setOutgoing(previous =>
          previous.filter(id => id !== person.id)
        )

        setSubscriberCounts(previous => ({
          ...previous,
          [person.id]: Math.max(
            (previous[person.id] || 0) - 1,
            0
          )
        }))
      }
    } else {
      const { error } = await supabase
        .from('subscriptions')
        .insert({
          subscriber_id: user.id,
          creator_id: person.id
        })

      if (error) {
        alert(`Subscription failed: ${error.message}`)
      } else {
        setOutgoing(previous => [...previous, person.id])

        setSubscriberCounts(previous => ({
          ...previous,
          [person.id]: (previous[person.id] || 0) + 1
        }))
      }
    }

    setSubscribing(previous =>
      previous.filter(id => id !== person.id)
    )
  }

  async function loadMessages(person) {
    setMessagesLoading(true)

    const [sent, received] = await Promise.all([
      supabase
        .from('messages')
        .select('id, sender_id, recipient_id, content, created_at, read_at')
        .eq('sender_id', user.id)
        .eq('recipient_id', person.id)
        .order('created_at', { ascending: true }),

      supabase
        .from('messages')
        .select('id, sender_id, recipient_id, content, created_at, read_at')
        .eq('sender_id', person.id)
        .eq('recipient_id', user.id)
        .order('created_at', { ascending: true })
    ])

    if (sent.error || received.error) {
      alert(
        sent.error?.message ||
        received.error?.message ||
        'Could not load messages.'
      )
      setMessagesLoading(false)
      return
    }

    const combined = [
      ...(sent.data || []),
      ...(received.data || [])
    ].sort(
      (a, b) =>
        new Date(a.created_at) - new Date(b.created_at)
    )

    setMessages(combined)

    await supabase
      .from('messages')
      .update({ read_at: new Date().toISOString() })
      .eq('sender_id', person.id)
      .eq('recipient_id', user.id)
      .is('read_at', null)

    setMessagesLoading(false)
  }

  async function openChat(person) {
    const mutualSubscription =
      outgoing.includes(person.id) &&
      incoming.includes(person.id)

    if (!mutualSubscription) {
      alert('You can chat after you both subscribe to each other.')
      return
    }

    setActiveChat(person)
    setMessageDraft('')
    await loadMessages(person)
  }

  async function sendMessage() {
    const content = messageDraft.trim()

    if (!content || !activeChat || sending) return

    setSending(true)

    const { error } = await supabase
      .from('messages')
      .insert({
        sender_id: user.id,
        recipient_id: activeChat.id,
        content
      })

    if (error) {
      alert(`Message failed: ${error.message}`)
    } else {
      setMessageDraft('')
      await loadMessages(activeChat)
    }

    setSending(false)
  }

  useEffect(() => {
    if (user?.id) loadPeople()
  }, [user?.id])

  const mutual = person =>
    outgoing.includes(person.id) &&
    incoming.includes(person.id)

  const styles = {
    panel: {
      background: '#101a2b',
      border: '1px solid #203650',
      borderRadius: '14px',
      padding: '18px',
      marginBottom: '14px'
    },
    button: {
      padding: '10px 15px',
      borderRadius: '8px',
      border: 'none',
      background: 'linear-gradient(90deg, #0879ff, #00d9ff)',
      color: '#00111f',
      fontWeight: 'bold',
      cursor: 'pointer'
    },
    secondary: {
      padding: '9px 13px',
      borderRadius: '8px',
      border: '1px solid #294568',
      background: '#14243a',
      color: '#20d9ff',
      cursor: 'pointer'
    }
  }

  return (
    <section style={{ marginTop: '25px', color: 'white' }}>
      <h2 style={{ color: '#20d9ff' }}>Discover People</h2>

      <p style={{ color: '#829bb5' }}>
        Find real creators and registered members of NEXORA MEDIA.
      </p>

      <div style={{
        display: 'flex',
        gap: '10px',
        flexWrap: 'wrap',
        margin: '22px 0'
      }}>
        <input
          value={search}
          onChange={event => setSearch(event.target.value)}
          onKeyDown={event => {
            if (event.key === 'Enter') searchPeople()
          }}
          placeholder="Search username or display name..."
          style={{
            flex: 1,
            minWidth: '180px',
            padding: '13px',
            borderRadius: '9px',
            border: '1px solid #294568',
            background: '#101c30',
            color: 'white'
          }}
        />

        <button
          style={styles.button}
          onClick={searchPeople}
          disabled={searching}
        >
          {searching ? 'Searching...' : 'Search'}
        </button>

        <button
          style={styles.secondary}
          onClick={loadPeople}
        >
          Refresh
        </button>
      </div>

      {loading ? (
        <p style={{ color: '#829bb5' }}>Loading real accounts...</p>
      ) : people.length === 0 ? (
        <p style={{ color: '#829bb5' }}>
          No other registered accounts found.
        </p>
      ) : (
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))',
          gap: '16px'
        }}>
          {people.map(person => (
            <article key={person.id} style={styles.panel}>
              <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: '12px'
              }}>
                {person.avatar_url ? (
                  <img
                    src={person.avatar_url}
                    alt=""
                    style={{
                      width: '55px',
                      height: '55px',
                      borderRadius: '50%',
                      objectFit: 'cover'
                    }}
                  />
                ) : (
                  <div style={{
                    width: '55px',
                    height: '55px',
                    borderRadius: '50%',
                    background: '#123653',
                    display: 'grid',
                    placeItems: 'center',
                    color: '#20d9ff',
                    fontSize: '22px',
                    fontWeight: 'bold'
                  }}>
                    {(person.display_name || person.username || '?')
                      .charAt(0).toUpperCase()}
                  </div>
                )}

                <div style={{ minWidth: 0 }}>
                  <strong style={{
                    display: 'block',
                    overflowWrap: 'anywhere'
                  }}>
                    {person.display_name || person.username}
                  </strong>

                  <small style={{ color: '#20d9ff' }}>
                    @{person.username}
                  </small>
                </div>
              </div>

              <p style={{
                color: '#a9bdd2',
                fontSize: '13px',
                minHeight: '35px',
                overflowWrap: 'anywhere'
              }}>
                {person.bio || 'NEXORA MEDIA member'}
              </p>

              <p style={{
                color: '#829bb5',
                fontSize: '13px'
              }}>
                {subscriberCounts[person.id] || 0} Subscribers
              </p>

              <div style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: '8px'
              }}>
                <button
                  style={styles.button}
                  onClick={() => toggleSubscription(person)}
                  disabled={subscribing.includes(person.id)}
                >
                  {subscribing.includes(person.id)
                    ? 'Please wait...'
                    : outgoing.includes(person.id)
                      ? 'Subscribed'
                      : 'Subscribe'}
                </button>

                <button
                  style={styles.secondary}
                  onClick={() => onOpenProfile(person.id)}
                >
                  Profile
                </button>

                {mutual(person) && (
                  <button
                    style={styles.secondary}
                    onClick={() => openChat(person)}
                  >
                    Chat
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      {activeChat && (
        <div style={{
          position: 'fixed',
          inset: 0,
          zIndex: 500,
          background: '#000c',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '12px',
          boxSizing: 'border-box'
        }}>
          <section style={{
            width: 'min(500px, 100%)',
            height: 'min(650px, 90dvh)',
            background: '#081321',
            border: '1px solid #294568',
            borderRadius: '14px',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden'
          }}>
            <header style={{
              padding: '15px',
              background: '#101b30',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center'
            }}>
              <div>
                <strong>{activeChat.display_name || activeChat.username}</strong>
                <small style={{
                  display: 'block',
                  color: '#20d9ff'
                }}>
                  @{activeChat.username}
                </small>
              </div>

              <button
                style={styles.secondary}
                onClick={() => setActiveChat(null)}
              >
                Close
              </button>
            </header>

            <div style={{
              flex: 1,
              overflowY: 'auto',
              padding: '15px'
            }}>
              {messagesLoading ? (
                <p>Loading messages...</p>
              ) : messages.length === 0 ? (
                <p style={{ color: '#829bb5' }}>
                  Start your conversation.
                </p>
              ) : (
                messages.map(message => (
                  <div
                    key={message.id}
                    style={{
                      display: 'flex',
                      justifyContent:
                        message.sender_id === user.id
                          ? 'flex-end'
                          : 'flex-start',
                      marginBottom: '12px'
                    }}
                  >
                    <div style={{
                      maxWidth: '80%',
                      padding: '11px 13px',
                      borderRadius: '12px',
                      background:
                        message.sender_id === user.id
                          ? '#075db5'
                          : '#172a43',
                      overflowWrap: 'anywhere'
                    }}>
                      <p style={{ margin: 0 }}>{message.content}</p>

                      <small style={{
                        display: 'block',
                        marginTop: '6px',
                        color: '#c2d8ec',
                        fontSize: '10px'
                      }}>
                        {new Date(message.created_at).toLocaleString()}
                      </small>
                    </div>
                  </div>
                ))
              )}
            </div>

            <form
              onSubmit={event => {
                event.preventDefault()
                sendMessage()
              }}
              style={{
                display: 'flex',
                gap: '8px',
                padding: '12px',
                borderTop: '1px solid #203650'
              }}
            >
              <input
                value={messageDraft}
                onChange={event => setMessageDraft(event.target.value)}
                placeholder="Write a message..."
                maxLength={2000}
                style={{
                  flex: 1,
                  minWidth: 0,
                  padding: '12px',
                  borderRadius: '8px',
                  border: '1px solid #294568',
                  background: '#101c30',
                  color: 'white'
                }}
              />

              <button
                type="submit"
                style={styles.button}
                disabled={sending || !messageDraft.trim()}
              >
                {sending ? 'Sending...' : 'Send'}
              </button>
            </form>
          </section>
        </div>
      )}
    </section>
  )
}

export default ExplorePage
