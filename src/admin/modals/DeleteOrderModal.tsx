import { Button, Icon } from "../../components/ui"

import type { AdminCtx } from "../useAdminDashboard"

export function DeleteOrderModal({ d }: { d: AdminCtx }) {
  const {
    adminOrderError,
    deleteAdminOrder,
    deleteOrderTarget,
    deletingOrderId,
    setDeleteOrderTarget,
  } = d

  return (
    <>
      {deleteOrderTarget && (
        <div className="overlay">
          <div className="confirmation-modal">
            <span>
              <Icon name="bag" />
            </span>
            <h2>Are you sure you want to delete this order?</h2>
            <p>
              This permanently removes the order and its uploaded payment proof. Customer profiles
              and reviews are retained.
            </p>
            {adminOrderError && <p className="admin-form-error">{adminOrderError}</p>}
            <div>
              <Button
                disabled={deletingOrderId === deleteOrderTarget}
                onClick={() => void deleteAdminOrder()}
              >
                {deletingOrderId === deleteOrderTarget ? "Deleting…" : "Delete"}
              </Button>
              <Button variant="secondary" onClick={() => setDeleteOrderTarget(null)}>
                Keep Order
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
