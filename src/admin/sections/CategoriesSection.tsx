import type { AdminCtx } from "../useAdminDashboard"

export function CategoriesSection({ d }: { d: AdminCtx }) {
  const { categoryNames, enabledCategories, setEnabledCategories } = d

  return (
    <section className="admin-panel category-management">
      <div className="admin-panel-heading">
        <div>
          <span>Customer menu structure</span>
          <h2>Manage categories</h2>
        </div>
      </div>
      {categoryNames.map((category) => (
        <div key={category}>
          <span>{category}</span>
          <label>
            <input
              type="checkbox"
              checked={enabledCategories[category] !== false}
              onChange={(event) =>
                setEnabledCategories((current) => ({
                  ...current,
                  [category]: event.target.checked,
                }))
              }
            />
            {enabledCategories[category] === false ? "Disabled" : "Enabled"}
          </label>
        </div>
      ))}
    </section>
  )
}
