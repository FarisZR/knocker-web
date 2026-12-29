import {type FormEvent, useEffect, useRef, useState} from 'react'
import type {KnockerSession} from '@/utils/sessionStorage'

interface SettingsProps {
	profiles: KnockerSession[]
	current: KnockerSession | null
	onCancel: () => void
	onSubmit: (profile: KnockerSession) => void
}

function readSettings(event: FormEvent<HTMLFormElement>) {
	event.preventDefault()
	const fields = new FormData(event.currentTarget)
	return {
		endpoint: String(fields.get('endpoint')).trim(),
		token: String(fields.get('token')),
		ttl: Number(fields.get('ttl')) || null,
		ip: String(fields.get('ip')).trim() || null
	}
}
export function ServerSettings({
	profiles,
	current,
	onCancel,
	onSubmit
}: SettingsProps) {
	const dialog = useRef<HTMLDialogElement>(null)
	const [selected, setSelected] = useState(current)
	useEffect(() => {
		dialog.current?.showModal()
	}, [])
	return (
		<dialog
			aria-label='Server settings'
			className='settings'
			onCancel={onCancel}
			ref={dialog}
		>
			<h2>Server settings</h2>
			<p>
				This browser saves your last successful connection, including the API
				key. Only use a device and site you trust.
			</p>
			{profiles.length > 0 && (
				<label>
					Server
					<select
						onChange={event =>
							setSelected(
								profiles.find(item => item.endpoint === event.target.value) ??
									null
							)
						}
						value={selected?.endpoint ?? ''}
					>
						{profiles.map(item => (
							<option key={item.endpoint} value={item.endpoint}>
								{item.endpoint}
							</option>
						))}
						<option value=''>Add server</option>
					</select>
				</label>
			)}
			<form
				className='prefs'
				key={selected?.endpoint}
				onSubmit={event => onSubmit(readSettings(event))}
			>
				<label>
					Knocker endpoint URL
					<input
						defaultValue={selected?.endpoint}
						name='endpoint'
						pattern='https?://.+'
						placeholder='https://knocker.example.com'
						required={true}
						type='url'
					/>
				</label>
				<label>
					API token
					<input
						autoComplete='off'
						defaultValue={selected?.token}
						name='token'
						required={true}
						type='password'
					/>
				</label>
				<label>
					TTL (seconds)
					<input
						defaultValue={selected?.ttl ?? ''}
						min='1'
						name='ttl'
						placeholder='Server default'
						type='number'
					/>
				</label>
				<label>
					IP/CIDR to whitelist (optional)
					<input
						defaultValue={selected?.ip ?? ''}
						name='ip'
						placeholder='Current IP'
					/>
				</label>
				<div>
					<button onClick={onCancel} type='button'>
						Cancel
					</button>
					<button className='save' type='submit'>
						Save and knock
					</button>
				</div>
			</form>
		</dialog>
	)
}
