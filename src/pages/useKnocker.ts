import {useMutation} from '@tanstack/react-query'
import {useEffect, useState} from 'react'
import {checkStatus, knock} from '@/api/knocker'

import {getAutoKnock, setAutoKnock} from '@/utils/cookie'
import {
	type KnockerSession,
	loadSession,
	saveSession
} from '@/utils/sessionStorage'

async function requestAccess({
	session,
	action
}: {
	session: KnockerSession
	action: 'knock' | 'status'
}) {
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

export function useKnocker() {
	const [initial] = useState(loadSession)
	const [profiles, setProfiles] = useState(initial ? [initial] : [])

	const [automatic, setAutomatic] = useState(getAutoKnock)
	const {mutate, data, error, isPending, variables} = useMutation({
		mutationFn: requestAccess,
		onSuccess: (_, {session, action}) => {
			if (action === 'status') return
			saveSession(session)
			setProfiles(previous => [
				session,
				...previous.filter(item => item.endpoint !== session.endpoint)
			])
		}
	})
	const current = variables?.session ?? initial
	const checking = variables?.action === 'status'
	// Wait for StrictMode to finish mounting. Do not retry on errors or setting changes.
	useEffect(() => {
		if (!(initial?.endpoint && initial.token)) return
		const action = getAutoKnock() ? 'knock' : 'status'
		// /status can only report the caller's IP, never a remote target.
		if (action === 'status' && initial.ip) return
		const timer = setTimeout(() => mutate({action, session: initial}), 0)
		return () => clearTimeout(timer)
	}, [initial, mutate])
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
		data,
		error,
		isPending,
		checking
	}
}
