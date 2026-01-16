# Rating System Implementation

## Overview
The rating system allows tenants to rate properties they have viewed or rented. This provides valuable feedback to landlords and helps other potential tenants make informed decisions.

## Features

### 1. Tenant-Only Rating
- Only users with the `tenant` role can submit ratings
- One rating per tenant per property (enforced by database unique constraint)
- Tenants can update their rating at any time
- Tenants can delete their rating

### 2. Rating Components
- **Star Rating**: 1-5 stars (required)
- **Review Text**: Optional written review (max 1000 characters)
- **Average Rating**: Calculated automatically for each property
- **Rating Count**: Total number of ratings per property

### 3. API Endpoints

#### Submit/Update Rating
```
POST /api/properties/{id}/ratings
Authorization: Bearer {token}

Body:
{
  "rating": 5,
  "review": "Great property with excellent amenities!"
}

Response:
{
  "success": true,
  "message": "Rating submitted successfully",
  "rating": { id, user_id, property_id, rating, review, created_at, updated_at },
  "average_rating": 4.5,
  "total_ratings": 10
}
```

#### Get Property Ratings
```
GET /api/properties/{id}/ratings?page=1&per_page=10
Authorization: Bearer {token}

Response:
{
  "success": true,
  "ratings": [
    {
      "id": 1,
      "user_id": 5,
      "property_id": 10,
      "rating": 5,
      "review": "Excellent property!",
      "created_at": "2024-01-15T10:00:00Z",
      "updated_at": "2024-01-15T10:00:00Z",
      "user": {
        "id": 5,
        "name": "John Doe"
      }
    }
  ],
  "meta": {
    "current_page": 1,
    "last_page": 2,
    "per_page": 10,
    "total": 15,
    "average_rating": 4.5,
    "total_ratings": 15
  }
}
```

#### Get User's Rating for Property
```
GET /api/properties/{id}/ratings/my-rating
Authorization: Bearer {token}

Response:
{
  "success": true,
  "rating": {
    "id": 1,
    "user_id": 5,
    "property_id": 10,
    "rating": 5,
    "review": "Great property!",
    "created_at": "2024-01-15T10:00:00Z",
    "updated_at": "2024-01-15T10:00:00Z"
  }
}
```

#### Delete Rating
```
DELETE /api/properties/{id}/ratings
Authorization: Bearer {token}

Response:
{
  "success": true,
  "message": "Rating deleted successfully",
  "average_rating": 4.3,
  "total_ratings": 9
}
```

#### Get All User's Ratings
```
GET /api/ratings/my-ratings
Authorization: Bearer {token}

Response:
{
  "success": true,
  "ratings": [
    {
      "id": 1,
      "user_id": 5,
      "property_id": 10,
      "rating": 5,
      "review": "Great property!",
      "created_at": "2024-01-15T10:00:00Z",
      "updated_at": "2024-01-15T10:00:00Z",
      "property": {
        "id": 10,
        "title": "Modern Apartment",
        "location": "Serrekunda",
        "price": 5000
      }
    }
  ]
}
```

## Database Schema

### Ratings Table
```sql
CREATE TABLE ratings (
  id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  user_id BIGINT UNSIGNED NOT NULL,
  property_id BIGINT UNSIGNED NOT NULL,
  rating TINYINT UNSIGNED NOT NULL CHECK (rating >= 1 AND rating <= 5),
  review TEXT NULL,
  created_at TIMESTAMP NULL,
  updated_at TIMESTAMP NULL,
  
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (property_id) REFERENCES properties(id) ON DELETE CASCADE,
  UNIQUE KEY unique_user_property (user_id, property_id),
  INDEX idx_property_id (property_id),
  INDEX idx_user_id (user_id)
);
```

## Backend Implementation

### Files Created/Modified

1. **Migration**: `database/migrations/2026_01_16_200000_create_ratings_table.php`
   - Creates ratings table with constraints

2. **Model**: `app/Models/Rating.php`
   - Eloquent model with relationships
   - Scopes: `forProperty()`, `byUser()`
   - Relationships: `user()`, `property()`

3. **Controller**: `app/Http/Controllers/Api/RatingController.php`
   - Role-based access control (tenants only)
   - CRUD operations for ratings
   - Average rating calculation

4. **Routes**: `routes/api.php`
   - Rating endpoints added to properties group
   - My ratings endpoint in ratings group

5. **Property Model Updated**: `app/Models/Property.php`
   - Added `ratings()` relationship
   - Added `average_rating` computed attribute
   - Added `ratings_count` computed attribute

6. **User Model Updated**: `app/Models/User.php`
   - Added `ratings()` relationship

## Mobile App Implementation

### Services

1. **ratingService.js**: API client for rating operations
   - `submitRating(propertyId, rating, review)`
   - `getPropertyRatings(propertyId, page, perPage)`
   - `getMyRating(propertyId)`
   - `deleteRating(propertyId)`
   - `getMyRatings()`

### Components

1. **RatingComponent.js**: Rating submission form
   - Interactive star selection
   - Review text input with character counter
   - Submit/Update functionality
   - Loading states

2. **RatingDisplay.js**: Display ratings list
   - Average rating summary with stars
   - Individual rating cards with user info
   - Empty state for no ratings
   - Pagination support

### Screens

1. **PropertyRatingsScreen.js**: Full-screen ratings view
   - Display all ratings for a property
   - Submit/edit rating form (tenants only)
   - Pull-to-refresh
   - Role-based UI (show rating form only for tenants)

2. **PropertyDetailScreen.js** (Updated)
   - Added "Ratings & Reviews" button
   - Navigates to PropertyRatingsScreen

### Navigation

Updated `BottomTabs.js`:
- Registered PropertyRatingsScreen in all stacks (Home, Search, Profile)

## Usage Flow

### For Tenants

1. **View Property Details**
   - Browse properties as usual
   - Open property detail screen

2. **Access Ratings**
   - Tap "Ratings & Reviews" button
   - See all ratings for the property
   - View average rating and total count

3. **Submit Rating**
   - Tap "Rate this Property" button (if not rated yet)
   - Select star rating (1-5)
   - Optionally write a review (max 1000 chars)
   - Tap "Submit Rating"

4. **Update Rating**
   - If already rated, tap "Edit Your Rating"
   - Modify star rating or review
   - Tap "Update Rating"

5. **View Own Ratings**
   - Access through profile or ratings list
   - See all properties you've rated

### For Non-Tenants (Landlords, Property Owners, Agents)

1. **View Ratings Only**
   - Can view all ratings for any property
   - Cannot submit, edit, or delete ratings
   - "Rate this Property" button hidden

## Security & Validation

### Backend Validation
- Only tenants can submit ratings (403 Forbidden for others)
- Rating must be 1-5 (422 Validation Error otherwise)
- Review max 1000 characters
- One rating per user per property (database constraint)

### Error Handling
- 404: Property or rating not found
- 403: Not authorized (non-tenant trying to rate)
- 422: Validation errors (invalid rating value, review too long)
- 500: Server errors

## Testing

### Manual Testing Steps

1. **Test as Tenant**
   ```bash
   # Login as tenant
   POST /api/auth/login
   { "email": "tenant@test.com", "password": "password" }
   
   # Submit rating
   POST /api/properties/1/ratings
   { "rating": 5, "review": "Excellent!" }
   
   # Update rating
   POST /api/properties/1/ratings
   { "rating": 4, "review": "Good but could be better" }
   
   # Delete rating
   DELETE /api/properties/1/ratings
   ```

2. **Test as Non-Tenant**
   ```bash
   # Login as landlord
   POST /api/auth/login
   { "email": "landlord@test.com", "password": "password" }
   
   # Try to submit rating (should fail with 403)
   POST /api/properties/1/ratings
   { "rating": 5, "review": "Test" }
   
   # View ratings (should work)
   GET /api/properties/1/ratings
   ```

3. **Test Unique Constraint**
   ```bash
   # Submit rating twice for same property
   # Second request should update, not create duplicate
   ```

### Mobile App Testing

1. **Tenant Flow**
   - Login as tenant
   - Navigate to property details
   - Tap "Ratings & Reviews"
   - Submit a rating with review
   - Verify success message
   - Edit the rating
   - Verify update works
   - Pull to refresh
   - Verify updated data loads

2. **Non-Tenant Flow**
   - Login as landlord
   - Navigate to property details
   - Tap "Ratings & Reviews"
   - Verify no "Rate this Property" button
   - Verify can view all ratings
   - Try to submit rating (should show error)

## Performance Considerations

### Database Optimization
- Indexed on `property_id` for fast lookups
- Indexed on `user_id` for user's ratings list
- Unique constraint prevents duplicates

### API Optimization
- Pagination for ratings list (default 10 per page)
- Eager loading user data with ratings
- Average rating calculated via SQL AVG() function
- Cached average ratings could be added if needed

### Mobile App Optimization
- Pull-to-refresh for updated data
- Loading states during API calls
- Error handling with user-friendly messages
- Optimistic UI updates could be added

## Future Enhancements

### Potential Features
1. **Rating Categories**
   - Cleanliness, Location, Value, Amenities
   - Separate ratings for different aspects

2. **Helpful/Unhelpful Votes**
   - Allow users to vote on reviews
   - Sort by most helpful

3. **Photo Attachments**
   - Allow tenants to upload photos with reviews
   - Gallery view for rating photos

4. **Response System**
   - Allow landlords to respond to ratings
   - Show landlord responses below reviews

5. **Verified Ratings**
   - Badge for verified tenants (actually rented the property)
   - Filter to show only verified ratings

6. **Rating Reminders**
   - Notification after rental period ends
   - Encourage tenants to rate

7. **Analytics Dashboard**
   - Average rating trends over time
   - Rating distribution chart (5★, 4★, etc.)
   - Compare property ratings

## Migration Command

To create the ratings table:
```bash
cd laravel-backend
php artisan migrate --path=database/migrations/2026_01_16_200000_create_ratings_table.php
```

## Troubleshooting

### Rating Not Saving
- Check if user is authenticated
- Verify user role is "tenant"
- Check rating value is 1-5
- Verify property exists

### Duplicate Rating Error
- Database constraint prevents multiple ratings
- Use POST to update existing rating
- Check if rating already exists before creating

### Average Rating Not Updating
- Average is calculated on-demand via SQL
- No caching currently implemented
- Refresh property data to see latest average

### Navigation Error
- Verify PropertyRatingsScreen is registered in navigation
- Check navigation params are correct
- Ensure navigation stack includes the screen

## Documentation
- API endpoints documented in this file
- Mobile components have inline JSDoc comments
- Backend controller methods have docblock comments
