import {useEffect, useState} from 'react'
import type {Observation} from '@/pages/useKnocker'

interface DialProps {
	observation: Observation | undefined
	checking: boolean
	pending: boolean
	failed: boolean
	onKnock: () => void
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

function useCountdown(deadline: number) {
	const [now, setNow] = useState(Date.now)
	useEffect(() => {
		if (!deadline) return
		setNow(Date.now())
		const timer = setInterval(() => {
			const time = Date.now()
			setNow(time)
			if (time >= deadline) clearInterval(timer)
		}, 1000)
		return () => clearInterval(timer)
	}, [deadline])
	return Math.max(0, Math.ceil((deadline - now) / 1000))
}

function dialLabel({pending, checking, failed}: DialProps, active: boolean) {
	if (pending) {
		if (checking) return 'Checking'
		return active ? 'Renewing' : 'Knocking'
	}
	if (failed && !checking) return 'Retry'
	return active ? 'Renew' : 'Knock'
}

function accessLabel(
	{observation, pending, checking, failed}: DialProps,
	active: boolean
) {
	if (pending)
		return checking ? 'Checking current IP…' : 'Waiting for the server…'
	if (failed)
		return active ? 'Previous grant · last known status' : 'Request failed'
	if (active)
		return observation?.checked ? 'Access active' : 'Success! Access granted'
	if (observation?.data.expires_at) return 'Access expired'
	return observation ? 'No active grant' : 'Ready to knock'
}

function DialIcon({pending, active}: {pending: boolean; active: boolean}) {
	if (pending) return <span aria-hidden='true' className='dial-spinner' />
	return (
		<svg
			aria-hidden='true'
			fill='currentColor'
			height='48'
			viewBox='0 0 24 24'
			width='48'
		>
			{active ? (
				<path
					className='dial-check'
					d='M4 12l5 5L20 6'
					fill='none'
					pathLength='1'
					stroke='currentColor'
					strokeLinecap='round'
					strokeLinejoin='round'
					strokeWidth='2.6'
				/>
			) : (
				<path d='M14 1 4 14h7l-1 9 10-13h-7z' />
			)}
		</svg>
	)
}

export function KnockDial(props: DialProps) {
	const {observation, pending, onKnock, failed} = props
	const left = useCountdown(observation?.deadline ?? 0)
	const active = left > 0
	return (
		<div className={active ? 'active' : ''}>
			<button
				aria-busy={pending}
				className='dial'
				data-failed={failed}
				disabled={pending}
				onClick={onKnock}
				type='button'
			>
				{observation && active && (
					<svg aria-hidden='true' className='grant-ring' viewBox='0 0 100 100'>
						<circle
							cx='50'
							cy='50'
							pathLength='1'
							r='48'
							strokeDasharray='1'
							strokeDashoffset={1 - Math.min(1, left / observation.duration)}
						/>
					</svg>
				)}
				<span className='core'>
					<DialIcon active={active} pending={pending} />
					<b>{dialLabel(props, active)}</b>
				</span>
			</button>
			<div aria-live='polite' className='result'>
				{accessLabel(props, active)}
			</div>
			{observation && (
				<>
					<div className='meta'>
						{observation.data.whitelisted_entry}
						{observation.data.expires_at !== null && (
							<>
								<span>·</span>
								<span>{formatTime(left)} left</span>
							</>
						)}
					</div>
					{observation.data.expires_at !== null && (
						<p className='expiry'>
							{!observation.checked && (
								<>Granted for {observation.duration} seconds · </>
							)}
							Expires at {new Date(observation.deadline).toLocaleString()}
						</p>
					)}
				</>
			)}
		</div>
	)
}
