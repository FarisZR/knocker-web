import {useState} from 'react'
import {ClientHeader} from '@/components/ClientHeader'
import {KnockDial} from '@/components/KnockDial'
import {ServerSettings} from '@/components/ServerSettings'
import {getCookie, setCookie} from '@/utils/cookie'
import type {KnockerSession} from '@/utils/sessionStorage'
import {useKnocker} from './useKnocker'
import '../client.css'
export function KnockerPage() {
	const {
		current,
		profiles,
		automatic,
		toggle,
		mutate,
		observation,
		error,
		isPending,
		checking
	} = useKnocker()
	const [light, setLight] = useState(
		() => getCookie('knocker_theme') === 'light'
	)
	function toggleTheme() {
		setLight(!light)
		setCookie('knocker_theme', light ? 'dark' : 'light', 365)
	}
	const [editing, setEditing] = useState(false)
	function submit(session: KnockerSession) {
		setEditing(false)
		mutate({action: 'knock', session})
	}
	function openSettings() {
		setEditing(true)
	}
	function dial() {
		if (current) submit(current)
		else openSettings()
	}
	const data = observation?.data
	const requested = current?.ttl
	return (
		<div className={light ? 'client light' : 'client'}>
			<ClientHeader
				isPending={isPending}
				light={light}
				onTheme={toggleTheme}
				openSettings={openSettings}
			/>
			<div className='console'>
				<button
					className='profile'
					disabled={isPending}
					onClick={openSettings}
					type='button'
				>
					{current ? 'Server settings' : 'Set up a server'}
					<svg
						aria-hidden='true'
						fill='none'
						stroke='currentColor'
						strokeWidth='2'
						viewBox='0 0 24 24'
						width='18'
					>
						<path d='m6 9 6 6 6-6' />
					</svg>
				</button>
				<div className='host'>
					{current?.endpoint ?? 'Connect to your Knocker server'}
				</div>
				<KnockDial
					checking={checking}
					failed={Boolean(error)}
					observation={observation}
					onKnock={dial}
					pending={isPending}
				/>
				{error && <p role='alert'>Error: {error.message}</p>}
				{!observation?.checked &&
					data &&
					requested &&
					data.expires_in_seconds < requested && (
						<p className='warning'>
							TTL was capped by the server. Requested {requested}s, applied{' '}
							{data.expires_in_seconds}s.
						</p>
					)}
				{current && !current.ip && (
					<button
						className='check'
						disabled={isPending}
						onClick={() => mutate({session: current, action: 'status'})}
						type='button'
					>
						Check current IP
					</button>
				)}
				{profiles.length > 0 && (
					<label className='auto'>
						<input
							aria-checked={automatic}
							checked={automatic}
							onChange={toggle}
							role='switch'
							type='checkbox'
						/>{' '}
						Auto-knock on page load
					</label>
				)}
			</div>
			{editing && (
				<ServerSettings
					current={current ?? null}
					onCancel={() => setEditing(false)}
					onSubmit={submit}
					profiles={profiles}
				/>
			)}
			{import.meta.env.MODE === 'site' && (
				<a className='down' href='#about'>
					Discover Knocker ↓
				</a>
			)}
		</div>
	)
}
