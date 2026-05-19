import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { IScannerControls } from '@zxing/browser'
import type { FormEvent } from 'react'
import {
  Banknote,
  Boxes,
  Camera,
  Check,
  Edit3,
  LogOut,
  Minus,
  PackagePlus,
  Plus,
  Receipt,
  ScanBarcode,
  Search,
  ShoppingCart,
  Store,
  Trash2,
  User,
  X,
} from 'lucide-react'
import { supabase, signOut } from './supabaseClient'
import type { User as SupabaseUser } from '@supabase/supabase-js'
import './App.css'

type AppProps = {
  onHome?: () => void
  user?: SupabaseUser | null
  onLogout?: () => void
}

type Product = {
  id: string
  name: string
  sku: string
  barcode: string
  category: string
  price: number
  stock: number
  lowStockAt: number
  updatedAt: string
}

type ProductForm = {
  name: string
  sku: string
  barcode: string
  category: string
  price: string
  stock: string
  lowStockAt: string
}

type ViewMode = 'checkout' | 'catalog' | 'history' | 'reports'

type ScannerMode = 'productBarcode' | 'checkoutBarcode'

type CartLine = {
  productId: string
  quantity: number
}

type TransactionItem = {
  productId: string
  productName: string
  quantity: number
  price: number
  subtotal: number
}

type Transaction = {
  id: string
  items: TransactionItem[]
  total: number
  paymentMethod: 'cash'
  cashReceived: number
  change: number
  completedAt: string
}

async function readProducts(userId?: string): Promise<{ products: Product[] | null; error: string | null }> {
  try {
    let query = supabase
      .from('products')
      .select('*')
      .order('updated_at', { ascending: false })
    
    if (userId) {
      query = query.eq('user_id', userId)
    }
    
    const { data, error } = await query
    
    if (error) {
      console.error('Error fetching products:', error)
      return { products: null, error: 'Failed to load products from server.' }
    }
    
    const products = data.map((product: { id: string; name: string; sku: string; barcode: string; category: string; price: number; stock: number; low_stock_at: number; updated_at: string }) => ({
      id: product.id,
      name: product.name,
      sku: product.sku,
      barcode: product.barcode,
      category: product.category,
      price: product.price,
      stock: product.stock,
      lowStockAt: product.low_stock_at,
      updatedAt: product.updated_at,
    }))
    
    return { products, error: null }
  } catch (error) {
    console.error('Error fetching products:', error)
    return { products: null, error: 'Failed to load products from server.' }
  }
}

async function readTransactions(userId?: string): Promise<Transaction[]> {
  try {
    let query = supabase
      .from('transactions')
      .select('*')
      .order('completed_at', { ascending: false })
    
    // If user is logged in, filter by user_id
    if (userId) {
      query = query.eq('user_id', userId)
    }
    
    const { data, error } = await query
    
    if (error) {
      console.error('Error fetching transactions:', error)
      return []
    }
    
    return data.map((transaction: { id: string; items: TransactionItem[]; total: number; payment_method: 'cash'; cash_received: number; change: number; completed_at: string }) => ({
      id: transaction.id,
      items: transaction.items,
      total: transaction.total,
      paymentMethod: transaction.payment_method,
      cashReceived: transaction.cash_received,
      change: transaction.change,
      completedAt: transaction.completed_at,
    }))
  } catch (error) {
    console.error('Error fetching transactions:', error)
    return []
  }
}

const sampleProducts: Product[] = [
  {
    id: 'prod-iced-coffee',
    name: 'Iced Coffee',
    sku: 'DRK-COF-001',
    barcode: '4800001000011',
    category: 'Drinks',
    price: 95,
    stock: 18,
    lowStockAt: 8,
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'prod-rice-meal',
    name: 'Chicken Rice Meal',
    sku: 'FD-CHK-002',
    barcode: '4800001000028',
    category: 'Meals',
    price: 149,
    stock: 11,
    lowStockAt: 6,
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'prod-thermal-roll',
    name: 'Thermal Receipt Roll',
    sku: 'SUP-ROL-003',
    barcode: '4800001000035',
    category: 'Supplies',
    price: 38,
    stock: 4,
    lowStockAt: 5,
    updatedAt: new Date().toISOString(),
  },
]

const emptyForm: ProductForm = {
  name: '',
  sku: '',
  barcode: '',
  category: '',
  price: '',
  stock: '',
  lowStockAt: '5',
}

const currency = new Intl.NumberFormat('en-PH', {
  style: 'currency',
  currency: 'PHP',
})

function createId() {
  if (crypto.randomUUID) {
    return crypto.randomUUID()
  }

  return `prod-${Date.now()}`
}

function toForm(product: Product): ProductForm {
  return {
    name: product.name,
    sku: product.sku,
    barcode: product.barcode,
    category: product.category,
    price: String(product.price),
    stock: String(product.stock),
    lowStockAt: String(product.lowStockAt),
  }
}

function normalizeText(value: string) {
  return value.trim().toLowerCase()
}

function App({ onHome, user, onLogout }: AppProps) {
  const [currentUser, setCurrentUser] = useState<SupabaseUser | null>(user || null)

  const [products, setProducts] = useState<Product[]>([])
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [activeView, setActiveView] = useState<ViewMode>('checkout')
  const [form, setForm] = useState<ProductForm>(emptyForm)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [isProductModalOpen, setIsProductModalOpen] = useState(false)
  const [isScannerOpen, setIsScannerOpen] = useState(false)
  const [scannerMode, setScannerMode] = useState<ScannerMode>('productBarcode')
  const [query, setQuery] = useState('')
  const [checkoutQuery, setCheckoutQuery] = useState('')
  const [selectedCategory, setSelectedCategory] = useState<string>('')
  const [checkoutCategory, setCheckoutCategory] = useState<string>('')
  const [cartLines, setCartLines] = useState<CartLine[]>([])
  const [cashReceived, setCashReceived] = useState('')
  const [message, setMessage] = useState('Product catalog is ready.')
  const [error, setError] = useState('')
  const [scannerError, setScannerError] = useState('')
  const [scannerStatus, setScannerStatus] = useState('')
  const [saving, setSaving] = useState(false)
  const [skuWasEdited, setSkuWasEdited] = useState(false)
  const [lastTransaction, setLastTransaction] = useState<Transaction | null>(null)
  const [isReceiptOpen, setIsReceiptOpen] = useState(false)
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const scannerControlsRef = useRef<IScannerControls | null>(null)

  const stopScanner = useCallback(() => {
    scannerControlsRef.current?.stop()
    scannerControlsRef.current = null

    if (videoRef.current) {
      videoRef.current.srcObject = null
    }
  }, [])

  const resetForm = useCallback(() => {
    setForm(emptyForm)
    setEditingId(null)
    setError('')
    setSkuWasEdited(false)
  }, [])

  const closeScanner = useCallback(() => {
    stopScanner()
    setScannerStatus('')
    setIsScannerOpen(false)
  }, [stopScanner])

  const closeProductModal = useCallback(() => {
    resetForm()
    closeScanner()
    setIsProductModalOpen(false)
  }, [closeScanner, resetForm])

  useEffect(() => {
    async function loadProducts() {
      const userId = currentUser?.id
      const { products, error } = await readProducts(userId)
      if (error) {
        setError(error)
        return
      }
      if (products && products.length > 0) {
        setProducts(products)
      } else if (!products || products.length === 0) {
        setProducts(sampleProducts)
        setMessage('No products yet. Sample products loaded to get started.')
      }
    }
    loadProducts()
  }, [currentUser])

  useEffect(() => {
    async function loadTransactions() {
      const userId = currentUser?.id
      const data = await readTransactions(userId)
      setTransactions(data)
    }
    loadTransactions()
  }, [currentUser])

  useEffect(() => {
    if (!isProductModalOpen) {
      return
    }

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        closeProductModal()
      }
    }

    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', closeOnEscape)

    return () => {
      document.body.style.overflow = ''
      window.removeEventListener('keydown', closeOnEscape)
    }
  }, [closeProductModal, isProductModalOpen])

  const addProductByBarcode = useCallback(
    (barcode: string) => {
      const product = products.find(
        (item) => normalizeText(item.barcode) === normalizeText(barcode),
      )

      if (!product) {
        setScannerError(`No product found for barcode ${barcode}.`)
        setScannerStatus('Scan another item or add it in the catalog.')
        return
      }

      if (product.stock <= 0) {
        setScannerError(`${product.name} is out of stock.`)
        setScannerStatus('Scan another item.')
        return
      }

      setCartLines((current) => {
        const existingLine = current.find((line) => line.productId === product.id)

        if (existingLine) {
          return current.map((line) =>
            line.productId === product.id
              ? { ...line, quantity: Math.min(line.quantity + 1, product.stock) }
              : line,
          )
        }

        return [...current, { productId: product.id, quantity: 1 }]
      })

      setScannerError('')
      setScannerStatus(`${product.name} added to cart.`)
    },
    [products],
  )

  useEffect(() => {
    if (!isScannerOpen) {
      stopScanner()
      return
    }

    let didCancel = false

    async function startScanner() {
      if (!navigator.mediaDevices?.getUserMedia) {
        setScannerError('Camera scanning is not available in this browser.')
        setScannerStatus('')
        return
      }

      if (!videoRef.current) {
        return
      }

      setScannerError('')
      setScannerStatus('Starting camera...')

      try {
        const { BrowserMultiFormatReader } = await import('@zxing/browser')
        const reader = new BrowserMultiFormatReader()
        const controls = await reader.decodeFromConstraints(
          {
            video: {
              facingMode: { ideal: 'environment' },
            },
            audio: false,
          },
          videoRef.current,
          (result) => {
            if (!result || didCancel) {
              return
            }

            const barcode = result.getText()
            if (scannerMode === 'checkoutBarcode') {
              addProductByBarcode(barcode)
              return
            }

            setForm((current) => ({ ...current, barcode }))
            setError('')
            setScannerStatus(`Scanned ${barcode}`)
            closeScanner()
          },
        )

        if (didCancel) {
          controls.stop()
          return
        }

        scannerControlsRef.current = controls
        setScannerStatus('Point the camera at the barcode.')
      } catch {
        setScannerError(
          'Could not start the camera. Allow camera access or type the barcode manually.',
        )
        setScannerStatus('')
      }
    }

    void startScanner()

    return () => {
      didCancel = true
      stopScanner()
    }
  }, [addProductByBarcode, closeScanner, isScannerOpen, scannerMode, stopScanner])

  const filteredProducts = useMemo(() => {
    const needle = normalizeText(query)

    return products.filter((product) => {
      const matchesSearch = !needle ||
        [
          product.name,
          product.sku,
          product.barcode,
          product.category,
        ].some((value) => normalizeText(value).includes(needle))
      
      const matchesCategory = !selectedCategory || product.category === selectedCategory
      
      return matchesSearch && matchesCategory
    })
  }, [products, query, selectedCategory])

  const checkoutProducts = useMemo(() => {
    const needle = normalizeText(checkoutQuery)

    return products.filter((product) => {
      const matchesSearch = !needle ||
        [
          product.name,
          product.sku,
          product.barcode,
          product.category,
        ].some((value) => normalizeText(value).includes(needle))
      
      const matchesCategory = !checkoutCategory || product.category === checkoutCategory
      
      return matchesSearch && matchesCategory
    })
  }, [checkoutQuery, products, checkoutCategory])

  const cartItems = useMemo(
    () =>
      cartLines
        .map((line) => {
          const product = products.find((item) => item.id === line.productId)

          if (!product) {
            return null
          }

          return {
            product,
            quantity: Math.min(line.quantity, product.stock),
          }
        })
        .filter((item): item is { product: Product; quantity: number } =>
          Boolean(item),
        ),
    [cartLines, products],
  )

  const cartQuantity = useMemo(
    () => cartItems.reduce((total, item) => total + item.quantity, 0),
    [cartItems],
  )

  const cartSubtotal = useMemo(
    () =>
      cartItems.reduce(
        (total, item) => total + item.product.price * item.quantity,
        0,
      ),
    [cartItems],
  )

  const cashReceivedValue = useMemo(() => {
    const value = Number(cashReceived)
    return Number.isFinite(value) ? value : 0
  }, [cashReceived])

  const changeDue = Math.max(cashReceivedValue - cartSubtotal, 0)
  const balanceDue = Math.max(cartSubtotal - cashReceivedValue, 0)
  const canAcceptCash = cartItems.length > 0 && cashReceivedValue >= cartSubtotal

  const totalValue = useMemo(
    () =>
      products.reduce(
        (total, product) => total + product.price * product.stock,
        0,
      ),
    [products],
  )

  const lowStockCount = useMemo(
    () => products.filter((product) => product.stock <= product.lowStockAt).length,
    [products],
  )

  const categories = useMemo(
    () => Array.from(new Set(products.map((product) => product.category))).sort(),
    [products],
  )

  const dailySales = useMemo(() => {
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    
    const todayTransactions = transactions.filter(
      (transaction) => new Date(transaction.completedAt) >= today
    )
    
    const totalRevenue = todayTransactions.reduce(
      (sum, transaction) => sum + transaction.total,
      0
    )
    
    const totalItems = todayTransactions.reduce(
      (sum, transaction) => sum + transaction.items.reduce((itemSum, item) => itemSum + item.quantity, 0),
      0
    )
    
    const salesByCategory: Record<string, { revenue: number; items: number }> = {}
    
    todayTransactions.forEach((transaction) => {
      transaction.items.forEach((item) => {
        const product = products.find((p) => p.id === item.productId)
        if (product) {
          if (!salesByCategory[product.category]) {
            salesByCategory[product.category] = { revenue: 0, items: 0 }
          }
          salesByCategory[product.category].revenue += item.subtotal
          salesByCategory[product.category].items += item.quantity
        }
      })
    })
    
    return {
      totalRevenue,
      totalItems,
      transactionCount: todayTransactions.length,
      salesByCategory,
    }
  }, [transactions, products])

  function makeSkuPrefix(category: string, name: string) {
    const source = category.trim() || name.trim() || 'Product'
    const words = source
      .replace(/[^a-zA-Z0-9 ]/g, ' ')
      .split(' ')
      .filter(Boolean)

    if (!words.length) {
      return 'PRD'
    }

    return words
      .slice(0, 3)
      .map((word) => word.slice(0, 3).toUpperCase())
      .join('-')
  }

  function generateSku(category: string, name: string) {
    const prefix = makeSkuPrefix(category, name)
    const matchingNumbers = products
      .map((product) => {
        const match = product.sku.match(new RegExp(`^${prefix}-(\\d{3})$`, 'i'))
        return match ? Number(match[1]) : 0
      })
      .filter(Boolean)
    const nextNumber = Math.max(0, ...matchingNumbers) + 1

    return `${prefix}-${String(nextNumber).padStart(3, '0')}`
  }

  function updateField(field: keyof ProductForm, value: string) {
    setForm((current) => {
      const nextForm = { ...current, [field]: value }

      if (
        !editingId &&
        !skuWasEdited &&
        field === 'name'
      ) {
        const hasSkuSource =
          nextForm.name.trim().length > 0 || nextForm.category.trim().length > 0

        return {
          ...nextForm,
          sku: hasSkuSource ? generateSku(nextForm.category, nextForm.name) : '',
        }
      }

      return nextForm
    })

    if (field === 'sku') {
      setSkuWasEdited(true)
    }

    setError('')
  }

  function openBarcodeScanner() {
    setScannerError('')
    setScannerStatus('')
    setScannerMode('productBarcode')
    setIsScannerOpen(true)
  }

  function openCheckoutScanner() {
    setScannerError('')
    setScannerStatus('')
    setScannerMode('checkoutBarcode')
    setIsScannerOpen(true)
  }

  function closeBarcodeScanner() {
    closeScanner()
  }

  function getCartQuantity(productId: string) {
    return cartLines.find((line) => line.productId === productId)?.quantity ?? 0
  }

  function addToCart(product: Product) {
    if (product.stock <= 0) {
      return
    }

    setCartLines((current) => {
      const existingLine = current.find((line) => line.productId === product.id)

      if (existingLine) {
        return current.map((line) =>
          line.productId === product.id
            ? { ...line, quantity: Math.min(line.quantity + 1, product.stock) }
            : line,
        )
      }

      return [...current, { productId: product.id, quantity: 1 }]
    })
  }
  function setCartQuantity(productId: string, quantity: number) {
    const product = products.find((item) => item.id === productId)

    if (!product) {
      return
    }

    const nextQuantity = Math.min(Math.max(quantity, 0), product.stock)

    setCartLines((current) => {
      if (nextQuantity === 0) {
        return current.filter((line) => line.productId !== productId)
      }

      return current.map((line) =>
        line.productId === productId
          ? { ...line, quantity: nextQuantity }
          : line,
      )
    })
  }

  function removeFromCart(productId: string) {
    setCartLines((current) =>
      current.filter((line) => line.productId !== productId),
    )
  }

  function clearCart() {
    setCartLines([])
    setCashReceived('')
  }

  function updateCashReceived(value: string) {
    if (/^\d*\.?\d{0,2}$/.test(value)) {
      setCashReceived(value)
    }
  }

  function useExactCash() {
    setCashReceived(cartSubtotal ? String(cartSubtotal) : '')
  }

  function addTenderAmount(amount: number) {
    setCashReceived((current) => {
      const currentValue = Number(current)
      const nextValue = (Number.isFinite(currentValue) ? currentValue : 0) + amount

      return String(nextValue)
    })
  }

  function openCreateProduct() {
    resetForm()
    setIsProductModalOpen(true)
    setActiveView('catalog')
    setMessage('Adding a new product.')
  }

  function validateForm() {
    const price = Number(form.price)
    const stock = Number(form.stock)
    const lowStockAt = Number(form.lowStockAt)
    const sku = form.sku.trim()

    if (!form.name.trim()) {
      return 'Product name is required.'
    }

    if (!sku) {
      return 'SKU is required.'
    }

    if (!form.category.trim()) {
      return 'Category is required.'
    }

    if (!form.price.trim()) {
      return 'Price is required.'
    }

    if (!Number.isFinite(price) || price < 0) {
      return 'Price must be zero or higher.'
    }

    if (!form.stock.trim()) {
      return 'Stock is required.'
    }

    if (!Number.isInteger(stock) || stock < 0) {
      return 'Stock must be a whole number.'
    }

    if (!form.lowStockAt.trim()) {
      return 'Low-stock alert is required.'
    }

    if (!Number.isInteger(lowStockAt) || lowStockAt < 0) {
      return 'Low-stock alert must be a whole number.'
    }

    const skuOwner = products.find(
      (product) =>
        normalizeText(product.sku) === normalizeText(sku) &&
        product.id !== editingId,
    )

    if (skuOwner) {
      return 'SKU already exists. Use a unique SKU for each product.'
    }

    return ''
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (saving) return

    const validationError = validateForm()

    if (validationError) {
      setError(validationError)
      setMessage('')
      return
    }

    setSaving(true)
    const now = new Date().toISOString()
    const productData = {
      name: form.name.trim(),
      sku: form.sku.trim().toUpperCase(),
      barcode: form.barcode.trim(),
      category: form.category.trim(),
      price: Number(form.price),
      stock: Number(form.stock),
      low_stock_at: Number(form.lowStockAt),
      updated_at: now,
    }

    if (editingId) {
      const { error } = await supabase
        .from('products')
        .update(productData)
        .eq('id', editingId)
      
      if (error) {
        setSaving(false)
        setError('Failed to update product.')
        return
      }
      
      setProducts((current) =>
        current.map((product) =>
          product.id === editingId ? { ...product, ...productData, id: editingId, lowStockAt: Number(form.lowStockAt), updatedAt: now } : product,
        ),
      )
      setMessage(`${productData.name} was updated.`)
    } else {
      const userId = currentUser?.id
      const { data, error } = await supabase
        .from('products')
        .insert([{ id: createId(), user_id: userId, ...productData }])
        .select()
      
      if (error || !data) {
        setSaving(false)
        setError('Failed to add product.')
        return
      }
      
      const newProduct = data[0]
      setProducts((current) => [
        {
          id: newProduct.id,
          name: newProduct.name,
          sku: newProduct.sku,
          barcode: newProduct.barcode,
          category: newProduct.category,
          price: newProduct.price,
          stock: newProduct.stock,
          lowStockAt: newProduct.low_stock_at,
          updatedAt: newProduct.updated_at,
        },
        ...current,
      ])
      setMessage(`${productData.name} was added.`)
    }

    setSaving(false)
    resetForm()
    stopScanner()
    setIsScannerOpen(false)
    setIsProductModalOpen(false)
  }

  function editProduct(product: Product) {
    setEditingId(product.id)
    setForm(toForm(product))
    setIsProductModalOpen(true)
    setMessage(`Editing ${product.name}.`)
    setError('')
  }

  async function deleteProduct(product: Product) {
    if (saving) return

    const confirmed = window.confirm(`Delete ${product.name}?`)

    if (!confirmed) {
      return
    }

    setSaving(true)
    const { error } = await supabase
      .from('products')
      .delete()
      .eq('id', product.id)
    
    if (error) {
      setSaving(false)
      setError('Failed to delete product.')
      return
    }

    setSaving(false)
    setProducts((current) => current.filter((item) => item.id !== product.id))
    removeFromCart(product.id)
    setMessage(`${product.name} was deleted.`)

    if (editingId === product.id) {
      closeProductModal()
    }
  }

  function resetCatalog() {
    setProducts(sampleProducts)
    closeProductModal()
    clearCart()
    setQuery('')
    setMessage('Sample products restored.')
  }

  async function handleLogout() {
    const { error } = await signOut()
    if (error) {
      setError(error.message || 'Logout failed')
      return
    }
    setCurrentUser(null)
    setProducts(sampleProducts)
    setTransactions([])
    if (onLogout) {
      onLogout()
    }
  }

  async function completeSale() {
    if (saving) return

    setSaving(true)
    const transactionItems: TransactionItem[] = cartItems.map(({ product, quantity }) => ({
      productId: product.id,
      productName: product.name,
      quantity,
      price: product.price,
      subtotal: product.price * quantity,
    }))

    const transactionData = {
      user_id: currentUser?.id,
      items: transactionItems,
      total: cartSubtotal,
      payment_method: 'cash' as const,
      cash_received: cashReceivedValue,
      change: changeDue,
      completed_at: new Date().toISOString(),
    }

    const { data: transactionDataResult, error: transactionError } = await supabase
      .from('transactions')
      .insert([transactionData])
      .select()
    
    if (transactionError || !transactionDataResult) {
      setSaving(false)
      setError('Failed to complete sale.')
      return
    }

    const transaction: Transaction = {
      id: transactionDataResult[0].id,
      items: transactionItems,
      total: cartSubtotal,
      paymentMethod: 'cash',
      cashReceived: cashReceivedValue,
      change: changeDue,
      completedAt: transactionDataResult[0].completed_at,
    }

    setTransactions((current) => [transaction, ...current])

    // Update product stock
    for (const { product, quantity } of cartItems) {
      const { error: updateError } = await supabase
        .from('products')
        .update({ 
          stock: Math.max(0, product.stock - quantity),
          updated_at: new Date().toISOString(),
        })
        .eq('id', product.id)
      
      if (updateError) {
        console.error('Failed to update stock for', product.name, updateError)
      }
    }

    setProducts((current) =>
      current.map((product) => {
        const cartItem = cartItems.find((item) => item.product.id === product.id)
        if (!cartItem) {
          return product
        }
        return {
          ...product,
          stock: Math.max(0, product.stock - cartItem.quantity),
          updatedAt: new Date().toISOString(),
        }
      }),
    )

    setSaving(false)
    clearCart()
    setLastTransaction(transaction)
    setIsReceiptOpen(true)
    setMessage(`Sale completed. Total: ${currency.format(cartSubtotal)}`)
  }

  return (
    <main className="app-shell">
      <section className="hero-panel">
        <div>
          <p className="eyebrow">
            <span style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              {onHome ? (
                <button className="home-link" type="button" onClick={onHome}>
                  ← Home
                </button>
              ) : null}
              PocketPOS
              {currentUser && (
                <span style={{ fontSize: '13px', color: '#6b7280', fontWeight: 'normal' }}>
                  · {currentUser.email}
                </span>
              )}
              {currentUser && (
                <button
                  type="button"
                  onClick={handleLogout}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    marginLeft: '8px',
                    padding: '4px 10px',
                    fontSize: '12px',
                    background: '#fee2e2',
                    color: '#dc2626',
                    border: 'none',
                    borderRadius: '6px',
                    cursor: 'pointer',
                  }}
                >
                  <LogOut size={12} />
                  Logout
                </button>
              )}
              {!currentUser && (
                <button
                  type="button"
                  onClick={() => { window.location.href = '/auth' }}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    marginLeft: '8px',
                    padding: '4px 10px',
                    fontSize: '12px',
                    background: '#dbeafe',
                    color: '#2563eb',
                    border: 'none',
                    borderRadius: '6px',
                    cursor: 'pointer',
                  }}
                >
                  <User size={12} />
                  Login
                </button>
              )}
            </span>
          </p>
          <h1>{activeView === 'checkout' ? 'Checkout' : activeView === 'history' ? 'Transaction History' : activeView === 'reports' ? 'Sales Reports' : 'Products'}</h1>
          <p className="hero-copy">
            {activeView === 'checkout'
              ? 'Build an order quickly from your catalog and keep the cart ready for payment.'
              : activeView === 'history'
                ? 'View past sales and track your business performance.'
                : activeView === 'reports'
                  ? 'Analyze your sales data and track daily performance.'
                  : 'Keep the items you sell clean, searchable, priced, and ready for checkout.'}
          </p>
        </div>

        <div className="summary-grid" aria-label="Catalog summary">
          <div className="summary-item">
            <span>{products.length}</span>
            <small>Products</small>
          </div>
          <div className="summary-item">
            <span>{currency.format(totalValue)}</span>
            <small>Inventory value</small>
          </div>
          <div className="summary-item alert">
            <span>{lowStockCount}</span>
            <small>Low stock</small>
          </div>
        </div>
      </section>

      <nav className="app-nav" aria-label="PocketPOS sections">
        <button
          className={activeView === 'checkout' ? 'nav-button active' : 'nav-button'}
          type="button"
          onClick={() => setActiveView('checkout')}
        >
          <ShoppingCart size={18} />
          Checkout
          {cartQuantity > 0 ? <span>{cartQuantity}</span> : null}
        </button>
        <button
          className={activeView === 'catalog' ? 'nav-button active' : 'nav-button'}
          type="button"
          onClick={() => setActiveView('catalog')}
        >
          <Store size={18} />
          Catalog
        </button>
        <button
          className={activeView === 'history' ? 'nav-button active' : 'nav-button'}
          type="button"
          onClick={() => setActiveView('history')}
        >
          <Receipt size={18} />
          History
          {transactions.length > 0 ? <span>{transactions.length}</span> : null}
        </button>
        <button
          className={activeView === 'reports' ? 'nav-button active' : 'nav-button'}
          type="button"
          onClick={() => setActiveView('reports')}
        >
          <Receipt size={18} />
          Reports
        </button>
      </nav>

      <section className="workspace">
        {activeView === 'checkout' ? (
          <section className="checkout-grid" aria-label="Checkout workspace">
            <section className="checkout-products" aria-label="Sellable products">
              <div className="catalog-toolbar">
                <div>
                  <h2>Products</h2>
                  <p>Tap an item to add it to the cart.</p>
                </div>
                <div className="toolbar-actions">
                  <button
                    className="primary-action"
                    type="button"
                    onClick={openCheckoutScanner}
                  >
                    <ScanBarcode size={18} />
                    Scan Item
                  </button>
                  <button
                    className="ghost-action"
                    type="button"
                    onClick={openCreateProduct}
                  >
                    <PackagePlus size={17} />
                    Add Product
                  </button>
                </div>
              </div>

              <label className="search-box">
                <Search size={18} />
                <input
                  value={checkoutQuery}
                  onChange={(event) => setCheckoutQuery(event.target.value)}
                  placeholder="Search products for checkout"
                />
              </label>

              <label className="search-box">
                <select
                  value={checkoutCategory}
                  onChange={(event) => setCheckoutCategory(event.target.value)}
                >
                  <option value="">All Categories</option>
                  {categories.map((category) => (
                    <option key={category} value={category}>
                      {category}
                    </option>
                  ))}
                </select>
              </label>

              {isScannerOpen && scannerMode === 'checkoutBarcode' ? (
                <section className="scanner-panel checkout-scanner">
                  <div className="scanner-header">
                    <div>
                      <h3 className="scanner-title">
                        <Camera size={17} />
                        Scan Item
                      </h3>
                      <p>{scannerStatus || 'Point the camera at an item barcode.'}</p>
                    </div>
                    <button
                      className="icon-button"
                      type="button"
                      onClick={closeBarcodeScanner}
                      aria-label="Close checkout scanner"
                      title="Close scanner"
                    >
                      <X size={17} />
                    </button>
                  </div>
                  <div className="scanner-preview">
                    <video ref={videoRef} muted playsInline />
                    <div className="scan-frame" aria-hidden="true" />
                  </div>
                  {scannerError ? (
                    <p className="form-alert">{scannerError}</p>
                  ) : (
                    <p className="scanner-hint">
                      Matching products are added to the cart automatically.
                    </p>
                  )}
                </section>
              ) : null}

              <div className="checkout-product-grid">
                {checkoutProducts.length ? (
                  checkoutProducts.map((product) => {
                    const cartQuantityForProduct = getCartQuantity(product.id)
                    const isSoldOut = product.stock <= 0

                    return (
                      <button
                        className="checkout-product-tile"
                        type="button"
                        key={product.id}
                        onClick={() => addToCart(product)}
                        disabled={isSoldOut}
                      >
                        <span className="tile-category">{product.category}</span>
                        <strong>{product.name}</strong>
                        <span className="tile-meta">
                          {currency.format(product.price)} - {product.stock} left
                        </span>
                        <span className="tile-footer">
                          {isSoldOut
                            ? 'Sold out'
                            : cartQuantityForProduct
                              ? `${cartQuantityForProduct} in cart`
                              : product.sku}
                        </span>
                      </button>
                    )
                  })
                ) : (
                  <div className="empty-state checkout-empty">
                    <Boxes size={28} />
                    <h3>No products found</h3>
                    <p>Try another search or add a product to the catalog.</p>
                  </div>
                )}
              </div>
            </section>

            <aside className="cart-panel" aria-label="Cart">
              <div className="cart-header">
                <div>
                  <h2>Cart</h2>
                  <p>{cartQuantity} item{cartQuantity === 1 ? '' : 's'}</p>
                </div>
                <button
                  className="icon-button"
                  type="button"
                  onClick={clearCart}
                  disabled={cartItems.length === 0}
                  aria-label="Clear cart"
                  title="Clear cart"
                >
                  <Trash2 size={17} />
                </button>
              </div>

              <div className="cart-lines">
                {cartItems.length ? (
                  cartItems.map(({ product, quantity }) => (
                    <article className="cart-line" key={product.id}>
                      <div>
                        <h3>{product.name}</h3>
                        <p>
                          {currency.format(product.price)} - {product.stock} in
                          stock
                        </p>
                      </div>

                      <div className="quantity-stepper">
                        <button
                          className="icon-button"
                          type="button"
                          onClick={() =>
                            setCartQuantity(product.id, quantity - 1)
                          }
                          aria-label={`Decrease ${product.name}`}
                          title="Decrease quantity"
                        >
                          <Minus size={16} />
                        </button>
                        <strong>{quantity}</strong>
                        <button
                          className="icon-button"
                          type="button"
                          onClick={() =>
                            setCartQuantity(product.id, quantity + 1)
                          }
                          disabled={quantity >= product.stock}
                          aria-label={`Increase ${product.name}`}
                          title="Increase quantity"
                        >
                          <Plus size={16} />
                        </button>
                      </div>

                      <div className="cart-line-total">
                        <strong>{currency.format(product.price * quantity)}</strong>
                        <button
                          className="text-danger"
                          type="button"
                          onClick={() => removeFromCart(product.id)}
                        >
                          Remove
                        </button>
                      </div>
                    </article>
                  ))
                ) : (
                  <div className="empty-cart">
                    <ShoppingCart size={30} />
                    <h3>Cart is empty</h3>
                    <p>Select products to start an order.</p>
                  </div>
                )}
              </div>

              <div className="cart-summary">
                <div className="summary-row">
                  <span>Subtotal</span>
                  <strong>{currency.format(cartSubtotal)}</strong>
                </div>

                <section className="payment-panel" aria-label="Cash payment">
                  <div className="payment-header">
                    <h3>
                      <Banknote size={17} />
                      Cash Payment
                    </h3>
                    <span>{canAcceptCash ? 'Ready' : 'Pending'}</span>
                  </div>

                  <label>
                    Cash received
                    <input
                      value={cashReceived}
                      onChange={(event) =>
                        updateCashReceived(event.target.value)
                      }
                      placeholder="0.00"
                      inputMode="decimal"
                      disabled={cartItems.length === 0}
                    />
                  </label>

                  <div className="tender-grid" aria-label="Quick cash amounts">
                    <button
                      className="ghost-action"
                      type="button"
                      onClick={useExactCash}
                      disabled={cartItems.length === 0}
                    >
                      Exact
                    </button>
                    {[20, 50, 100, 500, 1000].map((amount) => (
                      <button
                        className="ghost-action"
                        type="button"
                        key={amount}
                        onClick={() => addTenderAmount(amount)}
                        disabled={cartItems.length === 0}
                      >
                        +{amount}
                      </button>
                    ))}
                  </div>

                  <div className="payment-totals">
                    <div className={balanceDue > 0 ? 'balance-due' : ''}>
                      <span>Balance</span>
                      <strong>{currency.format(balanceDue)}</strong>
                    </div>
                    <div className="change-due">
                      <span>Change</span>
                      <strong>{currency.format(changeDue)}</strong>
                    </div>
                  </div>
                </section>

                <button
                  className="primary-action"
                  type="button"
                  disabled={!canAcceptCash || saving}
                  onClick={completeSale}
                >
                  {saving ? 'Processing...' : 'Complete Sale'}
                </button>
              </div>
            </aside>
          </section>
        ) : activeView === 'history' ? (
          <section className="catalog-panel" aria-label="Transaction history">
            <div className="catalog-toolbar">
              <div>
                <h2>Transaction History</h2>
                <p>{transactions.length} transaction{transactions.length === 1 ? '' : 's'} recorded.</p>
              </div>
            </div>

            <div className="product-list">
              {transactions.length ? (
                transactions.map((transaction) => {
                  const date = new Date(transaction.completedAt)
                  const formattedDate = date.toLocaleDateString('en-PH', {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                  })
                  const formattedTime = date.toLocaleTimeString('en-PH', {
                    hour: '2-digit',
                    minute: '2-digit',
                  })

                  return (
                    <article className="product-card" key={transaction.id}>
                      <div className="product-main">
                        <div className="product-icon" aria-hidden="true">
                          <Receipt size={20} />
                        </div>
                        <div>
                          <h3>{currency.format(transaction.total)}</h3>
                          <div className="product-meta">
                            <span>{formattedDate}</span>
                            <span>{formattedTime}</span>
                            <span>{transaction.items.length} item{transaction.items.length === 1 ? '' : 's'}</span>
                          </div>
                        </div>
                      </div>

                      <div className="product-numbers">
                        <div>
                          <strong>{currency.format(transaction.cashReceived)}</strong>
                          <small>Cash received</small>
                        </div>
                        <div>
                          <strong>{currency.format(transaction.change)}</strong>
                          <small>Change</small>
                        </div>
                      </div>

                      <div className="product-actions">
                        <div className="transaction-items">
                          {transaction.items.map((item) => (
                            <div key={item.productId} className="transaction-item">
                              <span>{item.productName}</span>
                              <span>x{item.quantity}</span>
                              <span>{currency.format(item.subtotal)}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </article>
                  )
                })
              ) : (
                <div className="empty-state">
                  <Receipt size={28} />
                  <h3>No transactions yet</h3>
                  <p>Complete a sale to see it here.</p>
                </div>
              )}
            </div>
          </section>
        ) : activeView === 'reports' ? (
          <section className="catalog-panel" aria-label="Sales reports">
            <div className="catalog-toolbar">
              <div>
                <h2>Daily Sales Report</h2>
                <p>{new Date().toLocaleDateString('en-PH', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</p>
              </div>
            </div>

            <div className="summary-grid">
              <div className="summary-item">
                <span>{currency.format(dailySales.totalRevenue)}</span>
                <small>Total Revenue</small>
              </div>
              <div className="summary-item">
                <span>{dailySales.transactionCount}</span>
                <small>Transactions</small>
              </div>
              <div className="summary-item">
                <span>{dailySales.totalItems}</span>
                <small>Items Sold</small>
              </div>
            </div>

            <div className="product-list">
              <h3>Sales by Category</h3>
              {Object.keys(dailySales.salesByCategory).length ? (
                Object.entries(dailySales.salesByCategory).map(([category, data]) => (
                  <article className="product-card" key={category}>
                    <div className="product-main">
                      <div className="product-icon" aria-hidden="true">
                        <Boxes size={20} />
                      </div>
                      <div>
                        <h3>{category}</h3>
                        <div className="product-meta">
                          <span>{data.items} items sold</span>
                        </div>
                      </div>
                    </div>

                    <div className="product-numbers">
                      <div>
                        <strong>{currency.format(data.revenue)}</strong>
                        <small>Revenue</small>
                      </div>
                    </div>
                  </article>
                ))
              ) : (
                <div className="empty-state">
                  <Receipt size={28} />
                  <h3>No sales today</h3>
                  <p>Complete a sale to see daily reports.</p>
                </div>
              )}
            </div>
          </section>
        ) : (
          <section className="catalog-panel" aria-label="Product list">
          <div className="catalog-toolbar">
            <div>
              <h2>Catalog</h2>
              <p>{message || `${filteredProducts.length} products shown.`}</p>
            </div>
            <div className="toolbar-actions">
              <button
                className="primary-action"
                type="button"
                onClick={openCreateProduct}
              >
                <PackagePlus size={18} />
                Add Product
              </button>
              <button
                className="ghost-action"
                type="button"
                onClick={resetCatalog}
              >
                <Plus size={17} />
                Restore Samples
              </button>
            </div>
          </div>

          <label className="search-box">
            <Search size={18} />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search name, SKU, barcode, or category"
            />
          </label>

          <label className="search-box">
            <select
              value={selectedCategory}
              onChange={(event) => setSelectedCategory(event.target.value)}
            >
              <option value="">All Categories</option>
              {categories.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>
          </label>

          <div className="product-list">
            {filteredProducts.length ? (
              filteredProducts.map((product) => {
                const isLowStock = product.stock <= product.lowStockAt

                return (
                  <article className="product-card" key={product.id}>
                    <div className="product-main">
                      <div className="product-icon" aria-hidden="true">
                        <Boxes size={20} />
                      </div>
                      <div>
                        <h3>{product.name}</h3>
                        <div className="product-meta">
                          <span>{product.sku}</span>
                          {product.barcode ? <span>{product.barcode}</span> : null}
                          <span>{product.category}</span>
                        </div>
                      </div>
                    </div>

                    <div className="product-numbers">
                      <div>
                        <strong>{currency.format(product.price)}</strong>
                        <small>Price</small>
                      </div>
                      <div className={isLowStock ? 'stock-low' : ''}>
                        <strong>{product.stock}</strong>
                        <small>{isLowStock ? 'Low stock' : 'In stock'}</small>
                      </div>
                    </div>

                    <div className="product-actions">
                      <button
                        className="icon-button"
                        type="button"
                        onClick={() => editProduct(product)}
                        aria-label={`Edit ${product.name}`}
                        title="Edit product"
                      >
                        <Edit3 size={17} />
                      </button>
                      <button
                        className="icon-button danger"
                        type="button"
                        onClick={() => deleteProduct(product)}
                        disabled={saving}
                        aria-label={`Delete ${product.name}`}
                        title="Delete product"
                      >
                        <Trash2 size={17} />
                      </button>
                    </div>
                  </article>
                )
              })
            ) : (
              <div className="empty-state">
                <Boxes size={28} />
                <h3>No products found</h3>
                <p>Clear the search or add a new item to the catalog.</p>
              </div>
            )}
          </div>
          </section>
        )}
      </section>

      {isProductModalOpen ? (
        <div
          className="modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              closeProductModal()
            }
          }}
        >
          <form
            className="product-form modal-card"
            onSubmit={handleSubmit}
            role="dialog"
            aria-modal="true"
            aria-labelledby="product-modal-title"
          >
            <div className="form-header">
              <div>
                <h2 id="product-modal-title">
                  {editingId ? 'Edit Product' : 'Add Product'}
                </h2>
                <p>Enter the details cashiers need at checkout.</p>
              </div>
              <button
                className="icon-button"
                type="button"
                onClick={closeProductModal}
                aria-label="Close product form"
                title="Close"
              >
                <X size={18} />
              </button>
            </div>

            <label>
              Product name
              <input
                value={form.name}
                onChange={(event) => updateField('name', event.target.value)}
                placeholder="Iced Coffee"
                autoFocus
              />
            </label>

            <div className="field-row">
              <label>
                SKU
                <input
                  value={form.sku}
                  onChange={(event) => updateField('sku', event.target.value)}
                  placeholder="DRK-COF-001"
                />
              </label>
              <label>
                Barcode
                <div className="barcode-input-row">
                  <input
                    value={form.barcode}
                    onChange={(event) =>
                      updateField('barcode', event.target.value)
                    }
                    placeholder="4800001000011"
                    inputMode="numeric"
                  />
                  <button
                    className="scan-action"
                    type="button"
                    onClick={openBarcodeScanner}
                    aria-label="Scan barcode"
                    title="Scan barcode"
                  >
                    <ScanBarcode size={18} />
                  </button>
                </div>
              </label>
            </div>

            {isScannerOpen && scannerMode === 'productBarcode' ? (
              <section className="scanner-panel" aria-label="Barcode scanner">
                <div className="scanner-header">
                  <div>
                    <h3 className="scanner-title">
                      <Camera size={17} />
                      Scan Barcode
                    </h3>
                    <p>{scannerStatus || 'Allow camera access to scan.'}</p>
                  </div>
                  <button
                    className="icon-button"
                    type="button"
                    onClick={closeBarcodeScanner}
                    aria-label="Close barcode scanner"
                    title="Close scanner"
                  >
                    <X size={17} />
                  </button>
                </div>
                <div className="scanner-preview">
                  <video ref={videoRef} muted playsInline />
                  <div className="scan-frame" aria-hidden="true" />
                </div>
                {scannerError ? (
                  <p className="form-alert">{scannerError}</p>
                ) : (
                  <p className="scanner-hint">
                    Hold the barcode inside the frame. You can still type it
                    manually above.
                  </p>
                )}
              </section>
            ) : null}

            <label>
              Category
              <input
                value={form.category}
                onChange={(event) => updateField('category', event.target.value)}
                placeholder="Drinks"
                list="category-options"
              />
            </label>

            <datalist id="category-options">
              {categories.map((category) => (
                <option key={category} value={category} />
              ))}
            </datalist>

            <div className="field-row">
              <label>
                Price
                <input
                  value={form.price}
                  onChange={(event) => updateField('price', event.target.value)}
                  placeholder="95"
                  inputMode="decimal"
                />
              </label>
              <label>
                Stock
                <input
                  value={form.stock}
                  onChange={(event) => updateField('stock', event.target.value)}
                  placeholder="18"
                  inputMode="numeric"
                />
              </label>
            </div>

            <label>
              Low-stock alert
              <input
                value={form.lowStockAt}
                onChange={(event) =>
                  updateField('lowStockAt', event.target.value)
                }
                placeholder="5"
                inputMode="numeric"
              />
            </label>

            {error ? <p className="form-alert">{error}</p> : null}

            <div className="modal-actions">
              <button
                className="ghost-action"
                type="button"
                onClick={closeProductModal}
              >
                <X size={17} />
                Cancel
              </button>
              <button className="primary-action" type="submit" disabled={saving}>
                {saving ? 'Saving...' : editingId ? <Check size={18} /> : <PackagePlus size={18} />}
                {saving ? '' : editingId ? 'Save Changes' : 'Add Product'}
              </button>
            </div>
          </form>
        </div>
      ) : null}

      {isReceiptOpen && lastTransaction ? (
        <div
          className="modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setIsReceiptOpen(false)
            }
          }}
        >
          <div className="modal-card" role="dialog" aria-modal="true">
            <div className="modal-card-inner">
              <div className="form-header">
                <div>
                  <h2>Receipt</h2>
                  <p>Transaction #{lastTransaction.id.slice(0, 8)}</p>
                </div>
                <button
                  className="icon-button"
                  type="button"
                  onClick={() => setIsReceiptOpen(false)}
                  aria-label="Close receipt"
                  title="Close"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="receipt-content">
                <div className="receipt-header">
                  {currentUser?.user_metadata?.business_name ? (
                    <>
                      <p className="receipt-store-name">{currentUser.user_metadata.business_name as string}</p>
                      <p className="receipt-tagline">Powered by PocketPOS</p>
                    </>
                  ) : (
                    <>
                      <h3>POCKETPOS</h3>
                      <p className="receipt-tagline">Point of Sale</p>
                    </>
                  )}
                  <div className="receipt-divider" />
                  <p className="receipt-date">{new Date(lastTransaction.completedAt).toLocaleString()}</p>
                  <p className="receipt-id">Trans #{lastTransaction.id.slice(0, 8).toUpperCase()}</p>
                  <div className="receipt-divider" />
                </div>

                <div className="receipt-items">
                  <div className="receipt-items-header">
                    <span>Qty</span>
                    <span>Item</span>
                    <span>Amount</span>
                  </div>
                  {lastTransaction.items.map((item) => (
                    <div key={item.productId} className="receipt-item-row">
                      <span>{item.quantity}</span>
                      <span>{item.productName}</span>
                      <span>{currency.format(item.subtotal)}</span>
                    </div>
                  ))}
                </div>

                <div className="receipt-divider" />

                <div className="receipt-totals">
                  <div className="receipt-row">
                    <span>Subtotal</span>
                    <span>{currency.format(lastTransaction.total)}</span>
                  </div>
                  <div className="receipt-row">
                    <span>Cash</span>
                    <span>{currency.format(lastTransaction.cashReceived)}</span>
                  </div>
                  <div className="receipt-row receipt-row-change">
                    <span>Change</span>
                    <span>{currency.format(lastTransaction.change)}</span>
                  </div>
                  <div className="receipt-divider" />
                  <div className="receipt-row receipt-row-total">
                    <span>Total</span>
                    <span>{currency.format(lastTransaction.total)}</span>
                  </div>
                </div>

                <div className="receipt-footer">
                  <div className="receipt-divider" />
                  <p className="receipt-thanks">Thank you for your purchase!</p>
                  <p className="receipt-line">---</p>
                </div>
              </div>

              <div className="modal-actions">
                <button
                  className="ghost-action"
                  type="button"
                  onClick={() => setIsReceiptOpen(false)}
                >
                  Close
                </button>
                <button
                  className="primary-action"
                  type="button"
                  onClick={() => window.print()}
                >
                  Print Receipt
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </main>
  )
}

export default App
