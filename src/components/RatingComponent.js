import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

const RatingComponent = ({
  propertyId,
  initialRating = 0,
  initialReview = '',
  onSubmit,
  isLoading = false,
}) => {
  const [rating, setRating] = useState(initialRating);
  const [review, setReview] = useState(initialReview);
  const [hoveredStar, setHoveredStar] = useState(0);

  const handleSubmit = () => {
    if (rating === 0) {
      Alert.alert('Rating Required', 'Please select a rating before submitting.');
      return;
    }

    if (onSubmit) {
      onSubmit(rating, review);
    }
  };

  const renderStar = (starNumber) => {
    const isFilled = starNumber <= (hoveredStar || rating);

    return (
      <TouchableOpacity
        key={starNumber}
        onPress={() => setRating(starNumber)}
        onPressIn={() => setHoveredStar(starNumber)}
        onPressOut={() => setHoveredStar(0)}
        style={styles.starButton}
        disabled={isLoading}
      >
        <Ionicons
          name={isFilled ? 'star' : 'star-outline'}
          size={40}
          color={isFilled ? '#FFD700' : '#ccc'}
        />
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Rate this Property</Text>
      
      {/* Star Rating */}
      <View style={styles.starsContainer}>
        {[1, 2, 3, 4, 5].map(renderStar)}
      </View>

      {/* Rating Text */}
      {rating > 0 && (
        <Text style={styles.ratingText}>
          {rating} Star{rating !== 1 ? 's' : ''}
        </Text>
      )}

      {/* Review Input */}
      <TextInput
        style={styles.reviewInput}
        placeholder="Write a review (optional)"
        placeholderTextColor="#999"
        value={review}
        onChangeText={setReview}
        multiline
        numberOfLines={4}
        maxLength={1000}
        editable={!isLoading}
      />

      {/* Character Count */}
      <Text style={styles.characterCount}>{review.length}/1000</Text>

      {/* Submit Button */}
      <TouchableOpacity
        style={[styles.submitButton, isLoading && styles.submitButtonDisabled]}
        onPress={handleSubmit}
        disabled={isLoading || rating === 0}
      >
        {isLoading ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.submitButtonText}>
            {initialRating > 0 ? 'Update Rating' : 'Submit Rating'}
          </Text>
        )}
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  title: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 15,
    color: '#333',
  },
  starsContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginBottom: 10,
  },
  starButton: {
    padding: 5,
  },
  ratingText: {
    textAlign: 'center',
    fontSize: 16,
    color: '#666',
    marginBottom: 15,
  },
  reviewInput: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 12,
    fontSize: 14,
    minHeight: 100,
    textAlignVertical: 'top',
    marginBottom: 5,
    color: '#333',
  },
  characterCount: {
    textAlign: 'right',
    fontSize: 12,
    color: '#999',
    marginBottom: 15,
  },
  submitButton: {
    backgroundColor: '#4CAF50',
    borderRadius: 8,
    padding: 15,
    alignItems: 'center',
  },
  submitButtonDisabled: {
    backgroundColor: '#ccc',
  },
  submitButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
});

export default RatingComponent;
