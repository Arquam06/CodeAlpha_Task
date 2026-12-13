import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Award, MapPin, Plus, Trash2, User as UserIcon } from 'lucide-react'
import { PageShell } from '../components/MotionPrimitives'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { authApi } from '../services/api'
import type { Address } from '../types'

export function ProfilePage() {
  const { user, refreshUser } = useAuth()
  const { showToast } = useToast()

  const [fullName, setFullName] = useState('')
  const [phone, setPhone] = useState('')
  const [defaultLocation, setDefaultLocation] = useState('Downtown')
  const [dietaryPref, setDietaryPref] = useState<'all' | 'veg' | 'non_veg'>('all')
  const [addresses, setAddresses] = useState<Address[]>([])
  const [saving, setSaving] = useState(false)

  const [addrForm, setAddrForm] = useState({
    label: 'Home',
    street: '',
    city: 'Downtown',
    state: 'CA',
    postal_code: '',
    landmark: '',
    is_default: false,
  })

  const loadData = async () => {
    if (!user) return
    setFullName(user.full_name)
    setPhone(user.phone || '')
    setDefaultLocation(user.default_location || 'Downtown')
    setDietaryPref(user.dietary_preference || 'all')
    try {
      const addrs = await authApi.listAddresses()
      setAddresses(addrs)
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to load saved addresses', 'error')
    }
  }

  useEffect(() => {
    loadData()
  }, [user])

  if (!user) {
    return (
      <PageShell className="max-w-xl mx-auto px-4 py-16 text-center">
        <h2 className="text-2xl font-extrabold text-forest">Sign in to Manage Profile</h2>
        <Link to="/auth" className="inline-block mt-4 px-6 py-2.5 rounded-full bg-forest text-white text-sm font-bold">
          Sign In
        </Link>
      </PageShell>
    )
  }

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    try {
      await authApi.updateMe({
        full_name: fullName,
        phone,
        default_location: defaultLocation,
        dietary_preference: dietaryPref,
      })
      await refreshUser()
      showToast('Profile updated!', 'success')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update profile', 'error')
    } finally {
      setSaving(false)
    }
  }

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await authApi.createAddress(addrForm)
      setAddrForm({ label: 'Home', street: '', city: 'Downtown', state: 'CA', postal_code: '', landmark: '', is_default: false })
      showToast('Address saved!', 'success')
      loadData()
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not save address', 'error')
    }
  }

  const handleDeleteAddress = async (id: number) => {
    await authApi.deleteAddress(id)
    showToast('Address removed.', 'info')
    loadData()
  }

  return (
    <PageShell className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-emerald">Account Settings</p>
          <h1 className="text-3xl font-extrabold text-forest mt-1">Profile & Saved Addresses</h1>
        </div>
        <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-sage text-forest text-xs font-extrabold">
          <Award className="w-4 h-4 text-emerald" /> {user.loyalty_points || 0} Loyalty Points
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <form onSubmit={handleSaveProfile} className="lg:col-span-5 rounded-3xl bg-white border border-beige p-6 shadow-card space-y-4">
          <h2 className="font-bold text-lg text-forest flex items-center gap-2">
            <UserIcon className="w-5 h-5 text-emerald" /> Personal Details
          </h2>
          <div>
            <label className="block text-xs font-bold text-charcoal mb-1">Full Name</label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-2xl bg-cream border border-beige text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-charcoal mb-1">Phone</label>
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-2xl bg-cream border border-beige text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-charcoal mb-1">Default Area</label>
            <select
              value={defaultLocation}
              onChange={(e) => setDefaultLocation(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-2xl bg-cream border border-beige text-sm"
            >
              <option value="Downtown">Downtown</option>
              <option value="Midtown">Midtown</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-charcoal mb-1">Dietary Preference</label>
            <select
              value={dietaryPref}
              onChange={(e) => setDietaryPref(e.target.value as any)}
              className="w-full px-3.5 py-2.5 rounded-2xl bg-cream border border-beige text-sm"
            >
              <option value="all">All Dishes</option>
              <option value="veg">Vegetarian Only</option>
              <option value="non_veg">Non-Vegetarian</option>
            </select>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="w-full py-3 rounded-full bg-forest hover:bg-emerald text-white text-sm font-bold"
          >
            {saving ? 'Saving...' : 'Save Profile'}
          </button>
        </form>

        <div className="lg:col-span-7 rounded-3xl bg-white border border-beige p-6 shadow-card space-y-5">
          <h2 className="font-bold text-lg text-forest flex items-center gap-2">
            <MapPin className="w-5 h-5 text-emerald" /> Saved Delivery Addresses
          </h2>

          <div className="space-y-3">
            {addresses.map((a) => (
              <div key={a.id} className="rounded-2xl bg-cream/70 border border-beige p-4 flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-extrabold text-forest uppercase">{a.label}</span>
                    {a.is_default && (
                      <span className="px-2 py-0.5 rounded-full bg-sage text-forest text-[10px] font-bold">Default</span>
                    )}
                  </div>
                  <p className="text-sm font-semibold text-charcoal mt-1">{a.street}</p>
                  <p className="text-xs text-warmgrey">
                    {a.city}, {a.state} {a.postal_code}
                  </p>
                </div>
                <button
                  onClick={() => handleDeleteAddress(a.id)}
                  className="p-2 rounded-xl text-warmgrey hover:text-red-600 hover:bg-red-50"
                  aria-label="Delete address"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>

          <form onSubmit={handleAddAddress} className="pt-4 border-t border-beige space-y-3">
            <p className="text-xs font-bold uppercase tracking-wider text-emerald flex items-center gap-1">
              <Plus className="w-3.5 h-3.5" /> Add New Address
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                required
                value={addrForm.label}
                onChange={(e) => setAddrForm({ ...addrForm, label: e.target.value })}
                placeholder="Label (Home / Office)"
                className="px-3 py-2 rounded-xl bg-cream border border-beige text-sm"
              />
              <input
                type="text"
                required
                value={addrForm.street}
                onChange={(e) => setAddrForm({ ...addrForm, street: e.target.value })}
                placeholder="Street & Apartment"
                className="px-3 py-2 rounded-xl bg-cream border border-beige text-sm"
              />
              <input
                type="text"
                required
                value={addrForm.city}
                onChange={(e) => setAddrForm({ ...addrForm, city: e.target.value })}
                placeholder="City"
                className="px-3 py-2 rounded-xl bg-cream border border-beige text-sm"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  required
                  value={addrForm.state}
                  onChange={(e) => setAddrForm({ ...addrForm, state: e.target.value })}
                  placeholder="State"
                  className="px-3 py-2 rounded-xl bg-cream border border-beige text-sm"
                />
                <input
                  type="text"
                  required
                  value={addrForm.postal_code}
                  onChange={(e) => setAddrForm({ ...addrForm, postal_code: e.target.value })}
                  placeholder="Postal Code"
                  className="px-3 py-2 rounded-xl bg-cream border border-beige text-sm"
                />
              </div>
            </div>
            <button type="submit" className="px-5 py-2 rounded-full bg-forest hover:bg-emerald text-white text-xs font-bold">
              Add Address
            </button>
          </form>
        </div>
      </div>
    </PageShell>
  )
}
