import { useEffect, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  useEmployeeLoginCredential,
  useUpsertEmployeeLoginCredential,
} from '@/features/hr-admin/loginCredentialHooks'
import { useAnyActionPending } from '@/features/hr-admin/hooks'
import { ProfileCard, profileBrandButtonClass } from '@/features/profile/components/ProfileLayout'
import { cn } from '@/lib/utils'
import { profileInputClass, profileLabelClass } from './profileFormLayout'

interface EmployeeLoginCredentialCardProps {
  employeeId: string
  canEdit: boolean
}

export function EmployeeLoginCredentialCard({
  employeeId,
  canEdit,
}: EmployeeLoginCredentialCardProps) {
  const { data, isLoading } = useEmployeeLoginCredential(employeeId, canEdit)
  const upsert = useUpsertEmployeeLoginCredential(employeeId)
  const anyActionPending = useAnyActionPending()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')

  useEffect(() => {
    if (data?.username) setUsername(data.username)
  }, [data?.username])

  if (!canEdit) return null

  const hasCredential = Boolean(data?.username)

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const u = username.trim()
    if (!u || password.length < 8) return
    upsert.mutate({ username: u, password }, { onSuccess: () => setPassword('') })
  }

  return (
    <ProfileCard
      title="Tài khoản đăng nhập"
      description="HR/Manager đặt username và mật khẩu — nhân viên đăng nhập thay cho Google."
    >
      {isLoading ? (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
          Đang tải…
        </div>
      ) : (
        <form
          className="grid items-end gap-x-6 gap-y-4 sm:grid-cols-2 xl:grid-cols-[1fr_1fr_auto]"
          onSubmit={onSubmit}
        >
          <div className="space-y-1.5">
            <Label htmlFor="login-username" className={profileLabelClass}>
              Username
            </Label>
            <Input
              id="login-username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Nhập username"
              autoComplete="off"
              className={profileInputClass}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="login-password" className={profileLabelClass}>
              Mật khẩu {hasCredential ? 'mới' : ''}
            </Label>
            <Input
              id="login-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Tối thiểu 8 ký tự"
              autoComplete="new-password"
              className={profileInputClass}
            />
          </div>
          <Button
            type="submit"
            className={cn(profileBrandButtonClass, 'h-10 min-h-10')}
            disabled={anyActionPending || !username.trim() || password.length < 8}
          >
            {upsert.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : hasCredential ? (
              'Cập nhật'
            ) : (
              'Tạo tài khoản'
            )}
          </Button>
        </form>
      )}
    </ProfileCard>
  )
}
