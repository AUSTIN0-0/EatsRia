import { Button, Icon } from "../../components/ui"

import type { AdminCtx } from "../useAdminDashboard"

export function DeleteCustomerModal({ d }: { d: AdminCtx }) {
  const { deactivateCustomer, deleteCustomerTarget, setDeleteCustomerTarget } = d

  return (
    <>
      {deleteCustomerTarget && (
        <div className="overlay">
          <div className="confirmation-modal">
            <span>
              <Icon name="user" />
            </span>
            <h2>Are you sure you want to deactivate this customer account?</h2>
            <p>Existing order records will be preserved for business reference.</p>
            <div>
              <Button onClick={() => deactivateCustomer(deleteCustomerTarget)}>
                Deactivate Customer
              </Button>
              <Button variant="secondary" onClick={() => setDeleteCustomerTarget(null)}>
                Cancel
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
