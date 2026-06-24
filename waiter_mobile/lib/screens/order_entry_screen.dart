import 'package:flutter/material.dart';
import '../services/api_service.dart';

class OrderEntryScreen extends StatefulWidget {
  final String tableNumber;
  final String section;
  final List<dynamic> activeOrders;

  const OrderEntryScreen({
    super.key,
    required this.tableNumber,
    required this.section,
    required this.activeOrders,
  });

  @override
  State<OrderEntryScreen> createState() => _OrderEntryScreenState();
}

class _OrderEntryScreenState extends State<OrderEntryScreen> {
  List<dynamic> _products = [];
  bool _isLoading = true;
  final Map<String, int> _cart = {}; // product_id -> quantity
  final _notesController = TextEditingController();
  String _selectedCategory = "All";

  @override
  void initState() {
    super.initState();
    _fetchProducts();
  }

  Future<void> _fetchProducts() async {
    final products = await ApiService.fetchProducts();
    setState(() {
      _products = products;
      _isLoading = false;
    });
  }

  // Get distinct categories
  List<String> _getCategories() {
    final categories = <String>["All"];
    for (var p in _products) {
      final cat = p['category']?.toString();
      if (cat != null && !categories.contains(cat)) {
        categories.add(cat);
      }
    }
    return categories;
  }

  void _addToCart(String productId) {
    setState(() {
      _cart[productId] = (_cart[productId] ?? 0) + 1;
    });
  }

  void _removeFromCart(String productId) {
    setState(() {
      final qty = _cart[productId] ?? 0;
      if (qty <= 1) {
        _cart.remove(productId);
      } else {
        _cart[productId] = qty - 1;
      }
    });
  }

  double _getCartTotal() {
    double total = 0;
    _cart.forEach((productId, qty) {
      final product = _products.firstWhere((p) => p['id'].toString() == productId, orElse: () => null);
      if (product != null) {
        total += (double.tryParse(product['price'].toString()) ?? 0) * qty;
      }
    });
    return total;
  }

  Future<void> _submitOrder() async {
    if (_cart.isEmpty) return;

    // Show confirmation dialog
    final confirm = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Confirm KOT'),
        content: Text('Send this order for Table ${widget.tableNumber} to the Kitchen?'),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(context).pop(false),
            child: const Text('Cancel'),
          ),
          ElevatedButton(
            onPressed: () => Navigator.of(context).pop(true),
            style: ElevatedButton.styleFrom(backgroundColor: Theme.of(context).colorScheme.primary),
            child: const Text('Send KOT', style: TextStyle(color: Colors.black)),
          ),
        ],
      ),
    );

    if (confirm != true) return;

    setState(() {
      _isLoading = true;
    });

    // Format items for API
    final itemsList = <Map<String, dynamic>>[];
    _cart.forEach((productId, qty) {
      final product = _products.firstWhere((p) => p['id'].toString() == productId);
      itemsList.add({
        'product_id': int.tryParse(productId) ?? productId,
        'quantity': qty,
        'price': double.tryParse(product['price'].toString()) ?? 0,
      });
    });

    final success = await ApiService.placeOrder(
      tableNumber: widget.tableNumber,
      section: widget.section,
      orderType: 'dine_in',
      notes: _notesController.text.trim(),
      items: itemsList,
    );

    if (success) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('KOT sent to kitchen successfully!'), backgroundColor: Colors.green),
        );
        Navigator.of(context).pop();
      }
    } else {
      setState(() {
        _isLoading = false;
      });
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Failed to place order. Check network.'), backgroundColor: Colors.red),
        );
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final categories = _getCategories();
    final filteredProducts = _selectedCategory == "All"
        ? _products
        : _products.where((p) => p['category']?.toString() == _selectedCategory).toList();

    return Scaffold(
      appBar: AppBar(
        title: Text('Table ${widget.tableNumber} · New Order'),
        actions: [
          if (widget.activeOrders.isNotEmpty)
            Chip(
              label: Text('${widget.activeOrders.length} Active Orders', style: const TextStyle(fontSize: 10)),
              backgroundColor: Colors.orange.withOpacity(0.2),
            ),
          const SizedBox(width: 8),
        ],
      ),
      body: _isLoading
          ? const Center(child: CircularProgressIndicator())
          : Column(
              children: [
                // Category Selector
                SizedBox(
                  height: 60,
                  child: ListView.builder(
                    scrollDirection: Axis.horizontal,
                    padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
                    itemCount: categories.length,
                    itemBuilder: (context, index) {
                      final cat = categories[index];
                      final isSelected = _selectedCategory == cat;
                      return Padding(
                        padding: const EdgeInsets.only(right: 8.0),
                        child: ChoiceChip(
                          label: Text(cat),
                          selected: isSelected,
                          selectedColor: Theme.of(context).colorScheme.primary,
                          labelStyle: TextStyle(
                            color: isSelected ? Colors.black : Colors.white,
                            fontWeight: isSelected ? FontWeight.bold : FontWeight.normal,
                          ),
                          onSelected: (selected) {
                            if (selected) {
                              setState(() {
                                _selectedCategory = cat;
                              });
                            }
                          },
                        ),
                      );
                    },
                  ),
                ),
                // Products Grid
                Expanded(
                  child: GridView.builder(
                    padding: const EdgeInsets.all(16),
                    gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                      crossAxisCount: 2,
                      crossAxisSpacing: 12,
                      mainAxisSpacing: 12,
                      childAspectRatio: 0.8,
                    ),
                    itemCount: filteredProducts.length,
                    itemBuilder: (context, index) {
                      final product = filteredProducts[index];
                      final productId = product['id'].toString();
                      final qty = _cart[productId] ?? 0;
                      final price = double.tryParse(product['price'].toString()) ?? 0;

                      return Card(
                        child: Padding(
                          padding: const EdgeInsets.all(12.0),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Expanded(
                                child: Container(
                                  width: double.infinity,
                                  decoration: BoxDecoration(
                                    color: const Color(0xFF27272A),
                                    borderRadius: BorderRadius.circular(8),
                                    image: product['image_url'] != null
                                        ? DecorationImage(
                                            image: NetworkImage(product['image_url']),
                                            fit: BoxFit.cover,
                                          )
                                        : null,
                                  ),
                                  child: product['image_url'] == null
                                      ? Icon(Icons.fastfood_outlined, color: Colors.grey.shade700, size: 36)
                                      : null,
                                ),
                              ),
                              const SizedBox(height: 8),
                              Text(
                                product['name'],
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 13),
                              ),
                              Text(
                                '₹${price.toStringAsFixed(2)}',
                                style: TextStyle(color: Theme.of(context).colorScheme.primary, fontSize: 12, fontWeight: FontWeight.bold),
                              ),
                              const SizedBox(height: 8),
                              qty > 0
                                  ? Row(
                                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                      children: [
                                        IconButton(
                                          icon: const Icon(Icons.remove_circle_outline, color: Colors.redAccent, size: 20),
                                          padding: EdgeInsets.zero,
                                          constraints: const BoxConstraints(),
                                          onPressed: () => _removeFromCart(productId),
                                        ),
                                        Text('$qty', style: const TextStyle(fontWeight: FontWeight.bold)),
                                        IconButton(
                                          icon: const Icon(Icons.add_circle_outline, color: Colors.green, size: 20),
                                          padding: EdgeInsets.zero,
                                          constraints: const BoxConstraints(),
                                          onPressed: () => _addToCart(productId),
                                        ),
                                      ],
                                    )
                                  : SizedBox(
                                      width: double.infinity,
                                      child: OutlinedButton(
                                        onPressed: () => _addToCart(productId),
                                        style: OutlinedButton.styleFrom(
                                          padding: const EdgeInsets.symmetric(vertical: 4),
                                          side: BorderSide(color: Theme.of(context).colorScheme.primary),
                                        ),
                                        child: const Text('Add to Order', style: TextStyle(fontSize: 11)),
                                      ),
                                    ),
                            ],
                          ),
                        ),
                      );
                    },
                  ),
                ),
                // Bottom Checkout Panel
                if (_cart.isNotEmpty)
                  Container(
                    padding: const EdgeInsets.all(16),
                    decoration: BoxDecoration(
                      color: Theme.of(context).colorScheme.surface,
                      border: const Border(top: BorderSide(color: Color(0xFF27272A))),
                    ),
                    child: Column(
                      children: [
                        TextField(
                          controller: _notesController,
                          maxLines: 1,
                          decoration: const InputDecoration(
                            hintText: 'Kitchen Instructions (e.g. Extra Gravy, Less Spicy)',
                            prefixIcon: Icon(Icons.edit_note),
                            border: UnderlineInputBorder(),
                          ),
                        ),
                        const SizedBox(height: 16),
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text('${_cart.length} Items Selected', style: const TextStyle(fontSize: 12, color: Colors.grey)),
                                Text('Total: ₹${_getCartTotal().toStringAsFixed(2)}',
                                    style: const TextStyle(fontSize: 18, fontWeight: FontWeight.black)),
                              ],
                            ),
                            ElevatedButton.icon(
                              onPressed: _submitOrder,
                              icon: const Icon(Icons.send_rounded, size: 16, color: Colors.black),
                              label: const Text('Send to Kitchen', style: TextStyle(fontWeight: FontWeight.bold, color: Colors.black)),
                              style: ElevatedButton.styleFrom(
                                backgroundColor: Theme.of(context).colorScheme.primary,
                                padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 14),
                                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                              ),
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),
              ],
            ),
    );
  }
}
