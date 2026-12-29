import {useMutation} from '@tanstack/react-query'
import {useEffect, useState} from 'react'
import {checkStatus, knock} from '@/api/knocker'

import {getAutoKnock, setAutoKnock} from '@/utils/preferences'
import {
	type KnockerSession,
	loadSession,
	saveSession
} from '@/utils/sessionStorage'

interface AccessRequest {
	session: KnockerSession
	action: 'knock' | 'status'
}

async function requestAccess({session, action}: AccessRequest) {
	try {
		if (action === 'status')
			return await checkStatus(session.endpoint, session.token)
		return await knock(session.endpoint, session.token, {
			// biome-ignore lint/style/useNamingConvention: API field
			ip_address: session.ip ?? undefined,
			ttl: session.ttl ?? undefined
		})
	} catch (error) {
		if (error instanceof TypeError && error.message === 'Failed to fetch') {
			throw new Error(
				'Failed to reach Knocker. Are you sure Knocker is running?'
			)
		}
		throw error
	}
}

export interface Observation {
	session: KnockerSession
	data: Awaited<ReturnType<typeof requestAccess>>
	deadline: number
	duration: number
	checked: boolean
}

function observe(
	previous: Observation | undefined,
	{session, action}: AccessRequest,
	data: Observation['data'],
	receivedAt: number
): Observation {
	// The server clock may differ from the browser's. Count down its remaining TTL.
	const deadline =
		data.expires_at === null ? 0 : receivedAt + data.expires_in_seconds * 1000

	const checked = action === 'status'
	const sameGrant =
		checked &&
		previous?.session === session &&
		previous.data.expires_at === data.expires_at &&
		previous.data.whitelisted_entry === data.whitelisted_entry
	return {
		session,
		data,
		deadline,
		checked,
		duration: sameGrant ? previous.duration : data.expires_in_seconds
	}
}
export function useKnocker() {
	const [last, setLast] = useState<Observation>()
	const [initial] = useState(loadSession)
	const [profiles, setProfiles] = useState(initial ? [initial] : [])

	const [autoOnLoad] = useState(getAutoKnock)
	const [automatic, setAutomatic] = useState(autoOnLoad)
	const {mutate, error, isPending, variables} = useMutation({
		mutationFn: requestAccess,
		onSuccess: (data, request) => {
			const {session, action} = request
			const receivedAt = Date.now()
			setLast(previous => observe(previous, request, data, receivedAt))
			if (action === 'status') return
			saveSession(session)
			setProfiles(previous => [
				session,
				...previous.filter(item => item.endpoint !== session.endpoint)
			])
		}
	})
	const current = variables?.session ?? initial
	// A pending request must not clear the last confirmed grant or carry it to a different profile.
	const observation = last?.session === current ? last : undefined
	const checking = variables?.action === 'status'
	// Wait for StrictMode to finish mounting. Do not retry on errors or setting changes.
	useEffect(() => {
		if (!(initial?.endpoint && initial.token)) return
		const action = autoOnLoad ? 'knock' : 'status'
		// /status can only report the caller's IP, never a remote target.
		if (action === 'status' && initial.ip) return
		const timer = setTimeout(() => mutate({action, session: initial}), 0)
		return () => clearTimeout(timer)
	}, [initial, autoOnLoad, mutate])
	function toggle() {
		setAutoKnock(!automatic)
		setAutomatic(!automatic)
	}
	return {
		current,
		profiles,
		automatic,
		toggle,
		mutate,
		observation,
		error,
		isPending,
		checking
	}
}
