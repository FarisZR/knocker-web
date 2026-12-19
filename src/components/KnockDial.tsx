import {useEffect, useState} from 'react'
import type {checkStatus} from '@/api/knocker'

interface DialProps {
	checking: boolean
	result: Awaited<ReturnType<typeof checkStatus>> | undefined
	pending: boolean
	onKnock: () => void
}
function remaining(expires: number) {
	return Math.max(0, expires - Math.floor(Date.now() / 1000))
}
function formatTime(seconds: number) {
	return [
		Math.floor(seconds / 3600),
		Math.floor(seconds / 60) % 60,
		seconds % 60
	]
		.map(unit => String(unit).padStart(2, '0'))
		.join(':')
}
function useCountdown(expires: number) {
	const [left, setLeft] = useState(() => remaining(expires))
	useEffect(() => {
		if (!expires) return
		const timer = setInterval(() => {
			const seconds = remaining(expires)
			setLeft(seconds)
			if (!seconds) clearInterval(timer)
		}, 1000)
		return () => clearInterval(timer)
	}, [expires])
	return left
}
export function KnockDial({result, pending, onKnock, checking}: DialProps) {
	const expires = result?.expires_at ?? 0
	const left = useCountdown(expires)
	const active = left > 0
	const status = accessLabel(result, pending, checking, active)
	return (
		<div className={active ? 'active' : ''}>
			<button
				className='dial'
				disabled={pending}
				onClick={onKnock}
				type='button'
			>
				<span className='core'>
					<svg
						aria-hidden='true'
						fill='currentColor'
						height='48'
						viewBox='0 0 24 24'
						width='48'
					>
						<path d='M14 1 4 14h7l-1 9 10-13h-7z' />
					</svg>
					<b>{active ? 'Renew' : 'Knock'}</b>
				</span>
			</button>
			<div aria-live='polite' className='result'>
				{status}
			</div>
			{result && (
				<>
					<div className='meta'>
						{result.whitelisted_entry}
						{expires !== 0 && <span>·</span>}
						{expires !== 0 && <span>{formatTime(left)} left</span>}
					</div>
					{expires !== 0 && (
						<p className='expiry'>
							{!checking && (
								<>Granted for {result.expires_in_seconds} seconds · </>
							)}
							Expires at {new Date(expires * 1000).toLocaleString()}
						</p>
					)}
				</>
			)}
		</div>
	)
}

function accessLabel(
	result: DialProps['result'],
	pending: boolean,
	checking: boolean,
	active: boolean
) {
	if (pending) return checking ? 'Checking access…' : 'Requesting access…'
	if (active) return checking ? 'Access active' : 'Success! Access granted'
	if (result?.expires_at) return 'Access expired'
	return result ? 'No active grant' : 'Ready to knock'
}
