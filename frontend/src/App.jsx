import React, { useState, useEffect } from 'react';
import toast, { Toaster } from 'react-hot-toast';
import {
  getPizzas,
  getBuilderOptions
} from './services/pizzaService';
import {
  registerUser,
  loginUser,
  getMe
} from './services/authService';
import {
  createPaymentOrder,
  verifyPayment,
  getMyOrders,
  getAllOrders,
  updateOrderStatus
} from './services/orderService';
import { getInventory, updateInventoryItem, triggerLowStockCheck } from './services/inventoryService';
import { getSocket, joinRoom } from './services/socket';

export default function App() {
  // Navigation & State
  const [activeTab, setActiveTab] = useState('menu'); // 'menu' | 'builder' | 'orders' | 'admin'
  const [pizzas, setPizzas] = useState([]);
  const [loadingPizzas, setLoadingPizzas] = useState(true);

  // User & Auth State
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('user')) || null;
    } catch {
      return null;
    }
  });
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [authMode, setAuthMode] = useState('login'); // 'login' | 'register'
  const [authForm, setAuthForm] = useState({ name: '', email: '', password: '' });
  const [authLoading, setAuthLoading] = useState(false);

  // Cart State
  const [cart, setCart] = useState([]);
  const [showCartDrawer, setShowCartDrawer] = useState(false);
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [checkoutLoading, setCheckoutLoading] = useState(false);

  // Custom Pizza Builder State
  const [builderOptions, setBuilderOptions] = useState({
    bases: [],
    sauces: [],
    cheeses: [],
    vegetables: []
  });
  const [selectedBase, setSelectedBase] = useState(null);
  const [selectedSauce, setSelectedSauce] = useState(null);
  const [selectedCheese, setSelectedCheese] = useState(null);
  const [selectedVeggies, setSelectedVeggies] = useState([]);
  const [builderLoading, setBuilderLoading] = useState(false);

  // Orders State
  const [myOrders, setMyOrders] = useState([]);
  const [allOrders, setAllOrders] = useState([]);
  const [inventoryList, setInventoryList] = useState([]);

  // 1. Initial Data Fetching
  useEffect(() => {
    fetchCatalog();
    fetchBuilderData();
    if (user) {
      fetchUserOrders();
      if (user.role === 'admin') fetchAdminData();
    }
  }, [user]);

  // Socket listener for real-time order updates
  useEffect(() => {
    if (user) {
      joinRoom({ userId: user._id, role: user.role });
      const socket = getSocket();
      socket.on('orderStatusUpdated', (data) => {
        toast.success(`Order #${data.orderId?.slice(-6) || ''} status updated to: ${data.status.toUpperCase()}`, {
          icon: '🍕',
          duration: 5000,
        });
        fetchUserOrders();
        if (user.role === 'admin') fetchAdminData();
      });
      return () => {
        socket.off('orderStatusUpdated');
      };
    }
  }, [user]);

  const fetchCatalog = async () => {
    setLoadingPizzas(true);
    try {
      const res = await getPizzas();
      setPizzas(res.data.pizzas || res.data || []);
    } catch (err) {
      console.error('Catalog fetch error:', err);
      // Fallback fallback data if API fails
      setPizzas([
        {
          _id: '1',
          name: 'Margherita Classic',
          description: 'Timeless favorite with fresh mozzarella, tomato basil sauce, and a classic crust.',
          image: 'https://images.unsplash.com/photo-1604382354936-07c5d9983bd3?w=800&q=80',
          basePrice: 199,
          category: 'Veg',
          suggestedBase: 'Classic'
        },
        {
          _id: '2',
          name: 'Farmhouse Veggie',
          description: 'Loaded with onion, capsicum, mushroom, and corn on a cheesy base.',
          image: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=800&q=80',
          basePrice: 249,
          category: 'Veg',
          suggestedBase: 'Pan'
        },
        {
          _id: '3',
          name: 'Cheese Burst Delight',
          description: 'An oozing molten cheese center wrapped in a cheese burst crust.',
          image: 'https://images.unsplash.com/photo-1548369937-47519962c11a?w=800&q=80',
          basePrice: 299,
          category: 'Veg',
          suggestedBase: 'Cheese Burst'
        },
        {
          _id: '4',
          name: 'Peri Peri Paneer',
          description: 'Spicy peri peri sauce topped with paneer, jalapeno, and capsicum.',
          image: 'https://images.unsplash.com/photo-1517244683847-7456b63c5969?w=800&q=80',
          basePrice: 279,
          category: 'Veg',
          suggestedBase: 'Thin Crust'
        }
      ]);
    } finally {
      setLoadingPizzas(false);
    }
  };

  const fetchBuilderData = async () => {
    setBuilderLoading(true);
    try {
      const res = await getBuilderOptions();
      const options = res.data.options || res.data;
      setBuilderOptions(options);
      if (options.bases?.length) setSelectedBase(options.bases[0]);
      if (options.sauces?.length) setSelectedSauce(options.sauces[0]);
      if (options.cheeses?.length) setSelectedCheese(options.cheeses[0]);
    } catch (err) {
      console.error('Builder options error:', err);
    } finally {
      setBuilderLoading(false);
    }
  };

  const fetchUserOrders = async () => {
    try {
      const res = await getMyOrders();
      setMyOrders(res.data.orders || res.data || []);
    } catch (err) {
      console.error('User orders fetch error:', err);
    }
  };

  const fetchAdminData = async () => {
    try {
      const [ordersRes, invRes] = await Promise.all([getAllOrders(), getInventory()]);
      setAllOrders(ordersRes.data.orders || ordersRes.data || []);
      setInventoryList(invRes.data.inventory || invRes.data || []);
    } catch (err) {
      console.error('Admin data fetch error:', err);
    }
  };

  // Auth Handlers
  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    setAuthLoading(true);
    try {
      if (authMode === 'login') {
        const res = await loginUser({ email: authForm.email, password: authForm.password });
        const { token, user } = res.data;
        localStorage.setItem('token', token);
        localStorage.setItem('user', JSON.stringify(user));
        setUser(user);
        toast.success(`Welcome back, ${user.name}! 👋`);
        setShowAuthModal(false);
      } else {
        await registerUser(authForm);
        toast.success('Registration successful! Please login.');
        setAuthMode('login');
      }
    } catch (err) {
      toast.error(err.friendlyMessage || err.response?.data?.message || 'Authentication failed');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setUser(null);
    setActiveTab('menu');
    toast.success('Logged out successfully');
  };

  // Cart Functions
  const addToCart = (item) => {
    setCart((prev) => {
      const existing = prev.find((i) => i.id === item.id);
      if (existing) {
        return prev.map((i) => (i.id === item.id ? { ...i, qty: i.qty + 1 } : i));
      }
      return [...prev, { ...item, qty: 1 }];
    });
    toast.success(`Added ${item.name} to cart! 🍕`);
  };

  const updateCartQty = (id, delta) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.id === id) {
            const newQty = item.qty + delta;
            return newQty > 0 ? { ...item, qty: newQty } : null;
          }
          return item;
        })
        .filter(Boolean)
    );
  };

  const cartTotal = cart.reduce((sum, item) => sum + item.price * item.qty, 0);

  // Custom Pizza Builder Calculations
  const calculateCustomPrice = () => {
    let price = 150; // base custom pizza charge
    if (selectedBase) price += selectedBase.price || 0;
    if (selectedSauce) price += selectedSauce.price || 0;
    if (selectedCheese) price += selectedCheese.price || 0;
    selectedVeggies.forEach((v) => (price += v.price || 0));
    return price;
  };

  const handleAddCustomPizzaToCart = () => {
    if (!selectedBase || !selectedSauce || !selectedCheese) {
      toast.error('Please select Base, Sauce, and Cheese!');
      return;
    }
    const customItem = {
      id: `custom-${Date.now()}`,
      isCustom: true,
      name: `Custom Pizza (${selectedBase.name})`,
      description: `Base: ${selectedBase.name}, Sauce: ${selectedSauce.name}, Cheese: ${selectedCheese.name}${
        selectedVeggies.length > 0 ? ', Veggies: ' + selectedVeggies.map((v) => v.name).join(', ') : ''
      }`,
      price: calculateCustomPrice(),
      customization: {
        base: selectedBase.name,
        sauce: selectedSauce.name,
        cheese: selectedCheese.name,
        veggies: selectedVeggies.map((v) => v.name)
      }
    };
    addToCart(customItem);
    setShowCartDrawer(true);
  };

  // Checkout Handler
  const handleCheckout = async () => {
    if (!user) {
      setShowCartDrawer(false);
      setShowAuthModal(true);
      toast.error('Please login to place an order!');
      return;
    }
    if (!deliveryAddress.trim()) {
      toast.error('Please enter delivery address!');
      return;
    }
    setCheckoutLoading(true);

    try {
      const itemsPayload = cart.map((item) => ({
        pizza: item.isCustom ? null : item._id || item.id,
        isCustom: !!item.isCustom,
        customization: item.customization || null,
        name: item.name,
        quantity: item.qty,
        price: item.price
      }));

      const paymentRes = await createPaymentOrder({
        items: itemsPayload,
        totalAmount: cartTotal,
        deliveryAddress
      });

      const orderData = paymentRes.data;

      // Check if Razorpay key is test/dummy or real
      if (window.Razorpay && orderData.razorpayOrderId) {
        const options = {
          key: orderData.keyId,
          amount: orderData.amount,
          currency: 'INR',
          name: 'SliceCraft Pizza',
          description: 'Payment for Pizza Order',
          order_id: orderData.razorpayOrderId,
          handler: async function (response) {
            try {
              await verifyPayment({
                orderId: orderData.orderId,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_order_id: response.razorpay_order_id,
                razorpay_signature: response.razorpay_signature
              });
              toast.success('🎉 Payment successful! Order placed!');
              setCart([]);
              setShowCartDrawer(false);
              setActiveTab('orders');
              fetchUserOrders();
            } catch (e) {
              toast.error('Payment verification failed');
            }
          },
          prefill: {
            name: user.name,
            email: user.email
          },
          theme: { color: '#f8432b' }
        };
        const rzp = new window.Razorpay(options);
        rzp.on('payment.failed', function () {
          toast.error('Payment cancelled or failed');
        });
        rzp.open();
      } else {
        // Direct mock success for dev/test environment
        toast.success('🎉 Order created successfully!');
        setCart([]);
        setShowCartDrawer(false);
        setActiveTab('orders');
        fetchUserOrders();
      }
    } catch (err) {
      toast.error(err.friendlyMessage || 'Checkout failed');
    } finally {
      setCheckoutLoading(false);
    }
  };

  // Admin Actions
  const handleUpdateStatus = async (orderId, newStatus) => {
    try {
      await updateOrderStatus(orderId, newStatus);
      toast.success(`Order #${orderId.slice(-6)} set to ${newStatus}`);
      fetchAdminData();
    } catch (err) {
      toast.error('Failed to update status');
    }
  };

  const handleStockUpdate = async (id, currentQty) => {
    const qtyStr = prompt('Enter new stock quantity:', currentQty);
    if (qtyStr === null) return;
    const quantity = parseInt(qtyStr, 10);
    if (isNaN(quantity)) return;

    try {
      await updateInventoryItem(id, { quantity });
      toast.success('Inventory updated');
      fetchAdminData();
    } catch (err) {
      toast.error('Failed to update stock');
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 flex flex-col font-sans">
      <Toaster position="top-right" />

      {/* Navbar */}
      <header className="sticky top-0 z-40 bg-white/90 backdrop-blur-md border-b border-slate-200 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
          <div className="flex items-center space-x-3 cursor-pointer" onClick={() => setActiveTab('menu')}>
            <span className="text-4xl">🍕</span>
            <div>
              <span className="font-display font-extrabold text-2xl tracking-tight text-slate-900">
                Slice<span className="text-brand-500">Craft</span>
              </span>
              <span className="block text-xs text-slate-500 font-medium -mt-1">Gourmet Artisanal Pizza</span>
            </div>
          </div>

          <nav className="hidden md:flex items-center space-x-1 bg-slate-100 p-1.5 rounded-full border border-slate-200">
            <button
              onClick={() => setActiveTab('menu')}
              className={`px-5 py-2 text-sm font-semibold rounded-full transition-all ${
                activeTab === 'menu' ? 'bg-brand-500 text-white shadow-md' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              📜 Menu Catalog
            </button>
            <button
              onClick={() => setActiveTab('builder')}
              className={`px-5 py-2 text-sm font-semibold rounded-full transition-all ${
                activeTab === 'builder' ? 'bg-brand-500 text-white shadow-md' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              🛠️ Build Custom Pizza
            </button>
            {user && (
              <button
                onClick={() => setActiveTab('orders')}
                className={`px-5 py-2 text-sm font-semibold rounded-full transition-all ${
                  activeTab === 'orders' ? 'bg-brand-500 text-white shadow-md' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                📦 Track Orders ({myOrders.length})
              </button>
            )}
            {user?.role === 'admin' && (
              <button
                onClick={() => setActiveTab('admin')}
                className={`px-5 py-2 text-sm font-semibold rounded-full transition-all ${
                  activeTab === 'admin' ? 'bg-amber-500 text-white shadow-md' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                👑 Admin Panel
              </button>
            )}
          </nav>

          <div className="flex items-center space-x-3">
            <button
              onClick={() => setShowCartDrawer(true)}
              className="relative bg-slate-900 hover:bg-slate-800 text-white px-4 py-2.5 rounded-full font-semibold flex items-center space-x-2 transition-all shadow-md active:scale-95"
            >
              <span>🛒 Cart</span>
              {cart.length > 0 && (
                <span className="bg-brand-500 text-white text-xs font-bold w-5 h-5 rounded-full flex items-center justify-center">
                  {cart.reduce((sum, item) => sum + item.qty, 0)}
                </span>
              )}
            </button>

            {user ? (
              <div className="flex items-center space-x-2 bg-slate-100 py-1.5 px-3 rounded-full border border-slate-200">
                <span className="text-xs font-bold text-slate-700">👤 {user.name}</span>
                <button
                  onClick={handleLogout}
                  className="text-xs bg-red-100 text-red-600 hover:bg-red-200 px-2 py-1 rounded-full font-semibold transition"
                >
                  Logout
                </button>
              </div>
            ) : (
              <button
                onClick={() => {
                  setAuthMode('login');
                  setShowAuthModal(true);
                }}
                className="bg-brand-500 hover:bg-brand-600 text-white px-5 py-2.5 rounded-full font-semibold text-sm transition shadow-md shadow-brand-500/20 active:scale-95"
              >
                Sign In
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-grow max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* TAB 1: MENU CATALOG */}
        {activeTab === 'menu' && (
          <div className="space-y-8 animate-fadeIn">
            {/* Hero Banner */}
            <div className="relative rounded-3xl bg-gradient-to-r from-slate-900 via-brand-900 to-slate-900 text-white p-8 sm:p-12 overflow-hidden shadow-2xl">
              <div className="relative z-10 max-w-2xl space-y-4">
                <span className="inline-block bg-brand-500 text-white text-xs font-extrabold uppercase tracking-widest px-3.5 py-1 rounded-full shadow-lg">
                  🔥 Freshly Baked Daily
                </span>
                <h1 className="text-4xl sm:text-5xl font-display font-extrabold leading-tight">
                  Hot, Artisanal Pizzas Delivered To Your Doorstep
                </h1>
                <p className="text-slate-300 text-base sm:text-lg">
                  Hand-tossed dough, imported Italian mozzarella, and premium farm-fresh toppings.
                </p>
                <div className="pt-2 flex flex-wrap gap-4">
                  <button
                    onClick={() => setActiveTab('builder')}
                    className="bg-brand-500 hover:bg-brand-600 text-white font-bold px-6 py-3 rounded-2xl shadow-lg transition transform hover:-translate-y-0.5"
                  >
                    🛠️ Craft Custom Pizza
                  </button>
                  <a
                    href="#catalog-pizzas"
                    className="bg-white/10 hover:bg-white/20 text-white border border-white/20 font-bold px-6 py-3 rounded-2xl transition"
                  >
                    Browse Menu 👇
                  </a>
                </div>
              </div>
              <div className="absolute right-4 bottom-0 opacity-20 lg:opacity-40 pointer-events-none text-9xl">
                🍕
              </div>
            </div>

            {/* Catalog Grid */}
            <div id="catalog-pizzas" className="space-y-6 pt-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-3xl font-display font-bold text-slate-900">Featured Pizzas</h2>
                  <p className="text-slate-500 text-sm">Select from our master chef curated signature pizzas</p>
                </div>
              </div>

              {loadingPizzas ? (
                <div className="py-20 text-center space-y-3">
                  <div className="spinner w-10 h-10 mx-auto"></div>
                  <p className="text-slate-500 font-medium">Loading delicious pizzas...</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {pizzas.map((pizza) => (
                    <div
                      key={pizza._id || pizza.id}
                      className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-sm hover:shadow-xl transition-all duration-300 flex flex-col group"
                    >
                      <div className="relative h-48 overflow-hidden bg-slate-100">
                        <img
                          src={pizza.image || 'https://images.unsplash.com/photo-1604382354936-07c5d9983bd3?w=800&q=80'}
                          alt={pizza.name}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        />
                        <span className="absolute top-4 left-4 bg-emerald-500 text-white text-xs font-bold px-3 py-1 rounded-full shadow-md">
                          {pizza.category || 'Veg'}
                        </span>
                      </div>
                      <div className="p-6 flex flex-col flex-grow space-y-4">
                        <div className="flex-grow space-y-2">
                          <h3 className="text-xl font-bold text-slate-900 group-hover:text-brand-500 transition-colors">
                            {pizza.name}
                          </h3>
                          <p className="text-slate-600 text-sm leading-relaxed">{pizza.description}</p>
                        </div>
                        <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
                          <div>
                            <span className="text-xs text-slate-400 font-semibold uppercase block">Price</span>
                            <span className="text-2xl font-black text-slate-900">₹{pizza.basePrice}</span>
                          </div>
                          <button
                            onClick={() =>
                              addToCart({
                                id: pizza._id || pizza.id,
                                name: pizza.name,
                                price: pizza.basePrice,
                                image: pizza.image
                              })
                            }
                            className="bg-brand-500 hover:bg-brand-600 text-white font-bold px-5 py-2.5 rounded-2xl shadow-md shadow-brand-500/20 transition active:scale-95 flex items-center space-x-1"
                          >
                            <span>Add</span> <span>+</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: CUSTOM PIZZA BUILDER */}
        {activeTab === 'builder' && (
          <div className="max-w-4xl mx-auto space-y-8 animate-fadeIn">
            <div className="text-center space-y-2">
              <span className="text-xs font-bold uppercase tracking-widest text-brand-500 bg-brand-50 px-3 py-1 rounded-full">
                Interactive Customizer
              </span>
              <h2 className="text-3xl font-display font-extrabold text-slate-900">Build Your Own Dream Pizza</h2>
              <p className="text-slate-500">Pick your base, sauce, cheese, and unlimited fresh vegetable toppings!</p>
            </div>

            {builderLoading ? (
              <div className="py-20 text-center space-y-3">
                <div className="spinner w-10 h-10 mx-auto"></div>
                <p className="text-slate-500">Fetching inventory & builder options...</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                {/* Left 2 Cols: Selections */}
                <div className="md:col-span-2 space-y-6">
                  {/* Step 1: Base */}
                  <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4">
                    <h3 className="font-bold text-lg text-slate-900 flex items-center space-x-2">
                      <span className="w-7 h-7 bg-brand-100 text-brand-600 rounded-full flex items-center justify-center text-sm font-black">
                        1
                      </span>
                      <span>Select Crust Base</span>
                    </h3>
                    <div className="grid grid-cols-2 gap-3">
                      {builderOptions.bases?.map((b) => (
                        <button
                          key={b._id}
                          onClick={() => setSelectedBase(b)}
                          className={`p-4 rounded-2xl border text-left transition-all ${
                            selectedBase?._id === b._id
                              ? 'border-brand-500 bg-brand-50/50 ring-2 ring-brand-500/20 font-bold'
                              : 'border-slate-200 hover:border-slate-300 bg-slate-50/50'
                          }`}
                        >
                          <div className="text-sm text-slate-900">{b.name}</div>
                          <div className="text-xs text-slate-500 mt-1">
                            {b.price === 0 ? 'Included' : `+₹${b.price}`}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Step 2: Sauce */}
                  <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4">
                    <h3 className="font-bold text-lg text-slate-900 flex items-center space-x-2">
                      <span className="w-7 h-7 bg-brand-100 text-brand-600 rounded-full flex items-center justify-center text-sm font-black">
                        2
                      </span>
                      <span>Select Sauce</span>
                    </h3>
                    <div className="grid grid-cols-2 gap-3">
                      {builderOptions.sauces?.map((s) => (
                        <button
                          key={s._id}
                          onClick={() => setSelectedSauce(s)}
                          className={`p-4 rounded-2xl border text-left transition-all ${
                            selectedSauce?._id === s._id
                              ? 'border-brand-500 bg-brand-50/50 ring-2 ring-brand-500/20 font-bold'
                              : 'border-slate-200 hover:border-slate-300 bg-slate-50/50'
                          }`}
                        >
                          <div className="text-sm text-slate-900">{s.name}</div>
                          <div className="text-xs text-slate-500 mt-1">
                            {s.price === 0 ? 'Included' : `+₹${s.price}`}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Step 3: Cheese */}
                  <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4">
                    <h3 className="font-bold text-lg text-slate-900 flex items-center space-x-2">
                      <span className="w-7 h-7 bg-brand-100 text-brand-600 rounded-full flex items-center justify-center text-sm font-black">
                        3
                      </span>
                      <span>Select Cheese</span>
                    </h3>
                    <div className="grid grid-cols-2 gap-3">
                      {builderOptions.cheeses?.map((c) => (
                        <button
                          key={c._id}
                          onClick={() => setSelectedCheese(c)}
                          className={`p-4 rounded-2xl border text-left transition-all ${
                            selectedCheese?._id === c._id
                              ? 'border-brand-500 bg-brand-50/50 ring-2 ring-brand-500/20 font-bold'
                              : 'border-slate-200 hover:border-slate-300 bg-slate-50/50'
                          }`}
                        >
                          <div className="text-sm text-slate-900">{c.name}</div>
                          <div className="text-xs text-slate-500 mt-1">
                            {c.price === 0 ? 'Included' : `+₹${c.price}`}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Step 4: Vegetables */}
                  <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4">
                    <h3 className="font-bold text-lg text-slate-900 flex items-center space-x-2">
                      <span className="w-7 h-7 bg-brand-100 text-brand-600 rounded-full flex items-center justify-center text-sm font-black">
                        4
                      </span>
                      <span>Choose Vegetables (Multi-select)</span>
                    </h3>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                      {builderOptions.vegetables?.map((v) => {
                        const isSelected = selectedVeggies.some((item) => item._id === v._id);
                        return (
                          <button
                            key={v._id}
                            onClick={() => {
                              if (isSelected) {
                                setSelectedVeggies(selectedVeggies.filter((item) => item._id !== v._id));
                              } else {
                                setSelectedVeggies([...selectedVeggies, v]);
                              }
                            }}
                            className={`p-3 rounded-2xl border text-left transition-all ${
                              isSelected
                                ? 'border-brand-500 bg-brand-500 text-white font-bold shadow-sm'
                                : 'border-slate-200 hover:border-slate-300 bg-slate-50/50 text-slate-800'
                            }`}
                          >
                            <div className="text-xs">{v.name}</div>
                            <div className={`text-[10px] mt-0.5 ${isSelected ? 'text-white/80' : 'text-slate-500'}`}>
                              +₹{v.price}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Right Col: Summary Card */}
                <div className="space-y-6">
                  <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-xl sticky top-28 space-y-6">
                    <h3 className="font-display font-bold text-xl text-slate-900 border-b border-slate-100 pb-4">
                      Pizza Summary
                    </h3>
                    <div className="space-y-3 text-sm text-slate-600">
                      <div className="flex justify-between">
                        <span>Crust:</span>
                        <span className="font-semibold text-slate-900">{selectedBase?.name || 'None'}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Sauce:</span>
                        <span className="font-semibold text-slate-900">{selectedSauce?.name || 'None'}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Cheese:</span>
                        <span className="font-semibold text-slate-900">{selectedCheese?.name || 'None'}</span>
                      </div>
                      <div className="space-y-1">
                        <span className="block text-xs font-semibold text-slate-400">Veggies:</span>
                        <div className="flex flex-wrap gap-1">
                          {selectedVeggies.length > 0 ? (
                            selectedVeggies.map((v) => (
                              <span
                                key={v._id}
                                className="bg-slate-100 text-slate-700 text-xs px-2 py-0.5 rounded-full"
                              >
                                {v.name}
                              </span>
                            ))
                          ) : (
                            <span className="text-xs text-slate-400">No veggies added</span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="border-t border-slate-100 pt-4 flex items-center justify-between">
                      <span className="font-bold text-slate-700">Custom Price</span>
                      <span className="text-3xl font-black text-brand-500">₹{calculateCustomPrice()}</span>
                    </div>

                    <button
                      onClick={handleAddCustomPizzaToCart}
                      className="w-full bg-brand-500 hover:bg-brand-600 text-white font-bold py-3.5 rounded-2xl shadow-lg shadow-brand-500/30 transition active:scale-95"
                    >
                      Add Custom Pizza To Cart 🛒
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: USER ORDERS & TRACKING */}
        {activeTab === 'orders' && (
          <div className="max-w-4xl mx-auto space-y-6 animate-fadeIn">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-3xl font-display font-bold text-slate-900">Your Orders & Real-time Status</h2>
                <p className="text-slate-500 text-sm">Track your pizza order live from kitchen to your door</p>
              </div>
              <button
                onClick={fetchUserOrders}
                className="bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold px-3.5 py-2 rounded-xl transition"
              >
                🔄 Refresh
              </button>
            </div>

            {myOrders.length === 0 ? (
              <div className="bg-white rounded-3xl p-12 text-center border border-slate-200 space-y-4">
                <span className="text-6xl block">📦</span>
                <h3 className="text-xl font-bold text-slate-800">No orders placed yet</h3>
                <p className="text-slate-500 text-sm">Explore our menu and place your first delicious order!</p>
                <button
                  onClick={() => setActiveTab('menu')}
                  className="bg-brand-500 text-white px-6 py-2.5 rounded-2xl font-bold text-sm shadow-md"
                >
                  Order Now 🍕
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {myOrders.map((order) => {
                  const statusColors = {
                    received: 'bg-blue-100 text-blue-800',
                    in_kitchen: 'bg-amber-100 text-amber-800',
                    sent_to_delivery: 'bg-purple-100 text-purple-800',
                    delivered: 'bg-emerald-100 text-emerald-800'
                  };
                  return (
                    <div key={order._id} className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-4">
                      <div className="flex flex-wrap items-center justify-between border-b border-slate-100 pb-4 gap-2">
                        <div>
                          <span className="text-xs text-slate-400 font-semibold block">ORDER ID</span>
                          <span className="font-mono font-bold text-slate-900">#{order._id.slice(-8)}</span>
                        </div>
                        <div>
                          <span className="text-xs text-slate-400 font-semibold block">DATE</span>
                          <span className="text-xs font-medium text-slate-600">
                            {new Date(order.createdAt).toLocaleString()}
                          </span>
                        </div>
                        <div>
                          <span className="text-xs text-slate-400 font-semibold block">STATUS</span>
                          <span
                            className={`text-xs font-bold uppercase px-3 py-1 rounded-full ${
                              statusColors[order.status] || 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {order.status?.replace('_', ' ')}
                          </span>
                        </div>
                      </div>

                      {/* Items */}
                      <div className="space-y-2">
                        {order.items?.map((item, idx) => (
                          <div key={idx} className="flex justify-between text-sm">
                            <span className="font-medium text-slate-800">
                              {item.quantity}x {item.name}
                            </span>
                            <span className="font-bold text-slate-900">₹{item.price * item.quantity}</span>
                          </div>
                        ))}
                      </div>

                      <div className="pt-3 border-t border-slate-100 flex justify-between items-center text-sm">
                        <span className="text-slate-500">Delivery Address: {order.deliveryAddress}</span>
                        <span className="text-lg font-black text-brand-500">Total: ₹{order.totalAmount}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 4: ADMIN DASHBOARD */}
        {activeTab === 'admin' && user?.role === 'admin' && (
          <div className="space-y-8 animate-fadeIn">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-3xl font-display font-extrabold text-slate-900">👑 Admin Management Dashboard</h2>
                <p className="text-slate-500 text-sm">Manage incoming customer orders and inventory stocks</p>
              </div>
              <button
                onClick={async () => {
                  try {
                    await triggerLowStockCheck();
                    toast.success('Triggered automated low-stock alert check!');
                  } catch (e) {
                    toast.error('Trigger failed');
                  }
                }}
                className="bg-amber-500 hover:bg-amber-600 text-white font-bold px-4 py-2 rounded-2xl text-xs shadow-md"
              >
                📧 Trigger Low-Stock Email Alert
              </button>
            </div>

            {/* Orders Management */}
            <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-4">
              <h3 className="text-xl font-bold text-slate-900">Incoming Orders ({allOrders.length})</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-bold text-slate-400 uppercase bg-slate-50">
                      <th className="p-3">Order ID</th>
                      <th className="p-3">User</th>
                      <th className="p-3">Total</th>
                      <th className="p-3">Current Status</th>
                      <th className="p-3">Update Status Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {allOrders.map((o) => (
                      <tr key={o._id} className="border-b border-slate-100 hover:bg-slate-50/50">
                        <td className="p-3 font-mono font-bold text-xs">#{o._id.slice(-6)}</td>
                        <td className="p-3">{o.user?.name || 'Customer'}</td>
                        <td className="p-3 font-bold text-slate-900">₹{o.totalAmount}</td>
                        <td className="p-3">
                          <span className="bg-slate-100 text-slate-800 text-xs font-bold px-2.5 py-1 rounded-full uppercase">
                            {o.status}
                          </span>
                        </td>
                        <td className="p-3 flex space-x-2">
                          {['received', 'in_kitchen', 'sent_to_delivery', 'delivered'].map((s) => (
                            <button
                              key={s}
                              onClick={() => handleUpdateStatus(o._id, s)}
                              disabled={o.status === s}
                              className={`text-[10px] font-bold px-2 py-1 rounded-lg transition ${
                                o.status === s
                                  ? 'bg-slate-900 text-white opacity-50 cursor-not-allowed'
                                  : 'bg-slate-100 hover:bg-brand-500 hover:text-white text-slate-700'
                              }`}
                            >
                              {s.replace('_', ' ')}
                            </button>
                          ))}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Inventory Management */}
            <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-4">
              <h3 className="text-xl font-bold text-slate-900">Inventory Stock Levels ({inventoryList.length})</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {inventoryList.map((item) => (
                  <div key={item._id} className="p-4 rounded-2xl border border-slate-200 bg-slate-50 space-y-2">
                    <div className="flex justify-between items-start">
                      <div>
                        <span className="text-[10px] font-bold uppercase text-slate-400">{item.type}</span>
                        <h4 className="font-bold text-slate-900 text-sm">{item.name}</h4>
                      </div>
                      <button
                        onClick={() => handleStockUpdate(item._id, item.quantity)}
                        className="text-xs bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold px-2 py-1 rounded-lg"
                      >
                        Edit
                      </button>
                    </div>
                    <div className="flex justify-between items-center text-xs">
                      <span>Stock:</span>
                      <span
                        className={`font-black text-sm ${
                          item.quantity <= item.threshold ? 'text-red-600 font-extrabold' : 'text-emerald-600'
                        }`}
                      >
                        {item.quantity} {item.quantity <= item.threshold && '⚠️ LOW'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Cart Drawer */}
      {showCartDrawer && (
        <div className="fixed inset-0 z-50 overflow-hidden bg-slate-900/50 backdrop-blur-sm flex justify-end">
          <div className="w-full max-w-md bg-white h-full shadow-2xl flex flex-col p-6 space-y-6 animate-fadeIn">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <h2 className="text-2xl font-display font-bold text-slate-900">Your Cart 🛒</h2>
              <button
                onClick={() => setShowCartDrawer(false)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 font-bold text-slate-600 text-sm"
              >
                ✕
              </button>
            </div>

            <div className="flex-grow overflow-y-auto space-y-4">
              {cart.length === 0 ? (
                <div className="py-20 text-center text-slate-400 space-y-2">
                  <span className="text-5xl block">🛒</span>
                  <p>Your cart is empty</p>
                </div>
              ) : (
                cart.map((item) => (
                  <div
                    key={item.id}
                    className="p-4 rounded-2xl border border-slate-100 bg-slate-50 flex items-center justify-between"
                  >
                    <div className="space-y-1 max-w-[200px]">
                      <h4 className="font-bold text-sm text-slate-900">{item.name}</h4>
                      {item.description && <p className="text-[11px] text-slate-500 line-clamp-2">{item.description}</p>}
                      <div className="text-xs font-black text-brand-500">₹{item.price * item.qty}</div>
                    </div>
                    <div className="flex items-center space-x-2 bg-white px-2 py-1 rounded-xl border border-slate-200">
                      <button
                        onClick={() => updateCartQty(item.id, -1)}
                        className="w-6 h-6 rounded-lg bg-slate-100 text-slate-700 font-bold text-xs"
                      >
                        -
                      </button>
                      <span className="text-xs font-bold text-slate-900">{item.qty}</span>
                      <button
                        onClick={() => updateCartQty(item.id, 1)}
                        className="w-6 h-6 rounded-lg bg-slate-100 text-slate-700 font-bold text-xs"
                      >
                        +
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            {cart.length > 0 && (
              <div className="border-t border-slate-100 pt-4 space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Delivery Address</label>
                  <textarea
                    rows="2"
                    value={deliveryAddress}
                    onChange={(e) => setDeliveryAddress(e.target.value)}
                    placeholder="Enter your full street address..."
                    className="w-full p-3 text-xs border border-slate-200 rounded-xl focus:ring-2 focus:ring-brand-500 outline-none"
                  ></textarea>
                </div>

                <div className="flex justify-between items-center">
                  <span className="font-bold text-slate-700">Total Payable</span>
                  <span className="text-3xl font-black text-slate-900">₹{cartTotal}</span>
                </div>

                <button
                  onClick={handleCheckout}
                  disabled={checkoutLoading}
                  className="w-full bg-brand-500 hover:bg-brand-600 text-white font-bold py-3.5 rounded-2xl shadow-lg transition active:scale-95 flex items-center justify-center space-x-2"
                >
                  {checkoutLoading ? (
                    <div className="spinner w-5 h-5"></div>
                  ) : (
                    <span>Proceed to Checkout 💳</span>
                  )}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Auth Modal */}
      {showAuthModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-8 max-w-md w-full shadow-2xl space-y-6 animate-fadeIn relative">
            <button
              onClick={() => setShowAuthModal(false)}
              className="absolute top-6 right-6 text-slate-400 hover:text-slate-600 font-bold"
            >
              ✕
            </button>
            <div className="text-center space-y-1">
              <h3 className="text-2xl font-display font-bold text-slate-900">
                {authMode === 'login' ? 'Welcome Back!' : 'Create Account'}
              </h3>
              <p className="text-xs text-slate-500">
                {authMode === 'login' ? 'Sign in to place orders & track delivery' : 'Join SliceCraft today'}
              </p>
            </div>

            <form onSubmit={handleAuthSubmit} className="space-y-4">
              {authMode === 'register' && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Full Name</label>
                  <input
                    type="text"
                    required
                    value={authForm.name}
                    onChange={(e) => setAuthForm({ ...authForm, name: e.target.value })}
                    placeholder="John Doe"
                    className="w-full p-3 text-sm border border-slate-200 rounded-xl focus:ring-2 focus:ring-brand-500 outline-none"
                  />
                </div>
              )}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Email Address</label>
                <input
                  type="email"
                  required
                  value={authForm.email}
                  onChange={(e) => setAuthForm({ ...authForm, email: e.target.value })}
                  placeholder="name@example.com"
                  className="w-full p-3 text-sm border border-slate-200 rounded-xl focus:ring-2 focus:ring-brand-500 outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Password</label>
                <input
                  type="password"
                  required
                  value={authForm.password}
                  onChange={(e) => setAuthForm({ ...authForm, password: e.target.value })}
                  placeholder="••••••••"
                  className="w-full p-3 text-sm border border-slate-200 rounded-xl focus:ring-2 focus:ring-brand-500 outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={authLoading}
                className="w-full bg-brand-500 hover:bg-brand-600 text-white font-bold py-3.5 rounded-2xl shadow-lg transition active:scale-95 flex items-center justify-center"
              >
                {authLoading ? <div className="spinner w-5 h-5"></div> : authMode === 'login' ? 'Sign In' : 'Sign Up'}
              </button>
            </form>

            <div className="text-center text-xs text-slate-500">
              {authMode === 'login' ? "Don't have an account? " : 'Already registered? '}
              <button
                onClick={() => setAuthMode(authMode === 'login' ? 'register' : 'login')}
                className="text-brand-500 font-bold hover:underline"
              >
                {authMode === 'login' ? 'Register here' : 'Login here'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
