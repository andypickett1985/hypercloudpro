import { Users } from "lucide-react"

export default function UsersPage() {
  return (
    <div className="p-8">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-3">
          <Users className="h-7 w-7 text-blue-600" />
          Users
        </h1>
        <p className="text-slate-600 dark:text-slate-400 mt-1">
          Manage portal users (coming soon)
        </p>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-12 text-center">
        <Users className="h-16 w-16 text-slate-300 dark:text-slate-600 mx-auto mb-4" />
        <h2 className="text-xl font-semibold text-slate-900 dark:text-white mb-2">
          User Management Coming Soon
        </h2>
        <p className="text-slate-600 dark:text-slate-400 max-w-md mx-auto">
          This feature is under development. You&apos;ll be able to add and manage portal users with different permission levels.
        </p>
      </div>
    </div>
  )
}

